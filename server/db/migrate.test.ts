import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

/**
 * Migration runner tests. Each test uses a fresh temp DB + temp migrations dir
 * so we never touch the real on-disk database or the committed migration files.
 *
 * The runner functions all accept `db` as a parameter (no module-level
 * dependency on `../db`), so we can hand them the singleton without
 * triggering circular-import issues in Vitest's ESM loader.
 */

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-migrate-'))
  process.env.DB_PATH = join(dir, 'migrate.db')
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAA'
  process.env.NODE_ENV = 'test'
})

async function loadMigrate() {
  const m = await import('./migrate')
  const { db } = await import('../db')
  return { ...m, db }
}

function makeTempMigrationsDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'tp-migs-'))
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content, 'utf-8')
  }
  return dir
}

function resetSchemaMigrations(db: import('node:sqlite').DatabaseSync) {
  // Wipe between tests so each starts from a known state.
  // (We intentionally leave OTHER tables alone — they're created by the
  // production bootstrap and are tangential to migration-runner behaviour.)
  db.exec(`DROP TABLE IF EXISTS schema_migrations`)
  db.exec(`DROP TABLE IF EXISTS _mig_test_widgets`)
  db.exec(`DROP TABLE IF EXISTS _mig_test_gadgets`)
}

describe('migration runner', () => {
  beforeEach(async () => {
    const { db } = await loadMigrate()
    resetSchemaMigrations(db)
  })

  it('applies pending migrations on an empty schema_migrations table', async () => {
    const { runMigrations, db } = await loadMigrate()
    const dir = makeTempMigrationsDir({
      '0001_widgets.sql': `CREATE TABLE _mig_test_widgets (id INTEGER PRIMARY KEY, name TEXT NOT NULL);`,
    })

    const results = runMigrations(db, { migrationsDir: dir })
    expect(results).toHaveLength(1)
    expect(results[0]!.status).toBe('applied')
    expect(results[0]!.filename).toBe('0001_widgets.sql')
    expect(typeof results[0]!.durationMs).toBe('number')

    // Table actually exists
    const row = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='_mig_test_widgets'`).get()
    expect(row).toBeTruthy()

    rmSync(dir, { recursive: true, force: true })
  })

  it('skips already-applied migrations on re-run (idempotent)', async () => {
    const { runMigrations, db } = await loadMigrate()
    const dir = makeTempMigrationsDir({
      '0001_widgets.sql': `CREATE TABLE _mig_test_widgets (id INTEGER PRIMARY KEY);`,
    })

    const first = runMigrations(db, { migrationsDir: dir })
    expect(first[0]!.status).toBe('applied')

    const second = runMigrations(db, { migrationsDir: dir })
    expect(second).toHaveLength(1)
    expect(second[0]!.status).toBe('skipped')

    rmSync(dir, { recursive: true, force: true })
  })

  it('applies multiple migrations in lexicographic order', async () => {
    const { runMigrations, db } = await loadMigrate()
    const dir = makeTempMigrationsDir({
      '0002_gadgets.sql':  `CREATE TABLE _mig_test_gadgets (id INTEGER PRIMARY KEY);`,
      '0001_widgets.sql':  `CREATE TABLE _mig_test_widgets (id INTEGER PRIMARY KEY);`,
    })

    const results = runMigrations(db, { migrationsDir: dir })
    expect(results.map(r => r.filename)).toEqual(['0001_widgets.sql', '0002_gadgets.sql'])
    expect(results.every(r => r.status === 'applied')).toBe(true)

    const rows = db.prepare(`SELECT filename FROM schema_migrations ORDER BY id`).all() as unknown as Array<{ filename: string }>
    expect(rows.map(r => r.filename)).toEqual(['0001_widgets.sql', '0002_gadgets.sql'])

    rmSync(dir, { recursive: true, force: true })
  })

  it('detects checksum mismatch when a previously-applied file has changed', async () => {
    const { runMigrations, db } = await loadMigrate()
    const dir = makeTempMigrationsDir({
      '0001_widgets.sql': `CREATE TABLE _mig_test_widgets (id INTEGER PRIMARY KEY);`,
    })

    const first = runMigrations(db, { migrationsDir: dir })
    expect(first[0]!.status).toBe('applied')

    // Mutate the file on disk — simulates someone editing a committed migration
    writeFileSync(join(dir, '0001_widgets.sql'), `CREATE TABLE _mig_test_widgets (id INTEGER PRIMARY KEY, extra TEXT);`, 'utf-8')

    const second = runMigrations(db, { migrationsDir: dir })
    expect(second[0]!.status).toBe('error')
    expect(second[0]!.error).toMatch(/checksum/i)

    rmSync(dir, { recursive: true, force: true })
  })

  it('rolls back when a migration fails mid-execution', async () => {
    const { runMigrations, db } = await loadMigrate()
    // First statement creates a table, second statement is invalid SQL
    const dir = makeTempMigrationsDir({
      '0001_broken.sql': `
        CREATE TABLE _mig_test_widgets (id INTEGER PRIMARY KEY);
        THIS IS NOT VALID SQL;
      `,
    })

    const results = runMigrations(db, { migrationsDir: dir })
    expect(results[0]!.status).toBe('error')

    // Rolled back — table must NOT exist, schema_migrations row must NOT exist
    const tableRow = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='_mig_test_widgets'`).get()
    expect(tableRow).toBeUndefined()

    const migRow = db.prepare(`SELECT * FROM schema_migrations WHERE filename = ?`).get('0001_broken.sql')
    expect(migRow).toBeUndefined()

    rmSync(dir, { recursive: true, force: true })
  })

  it('bailOnError: true throws on first failure', async () => {
    const { runMigrations, db } = await loadMigrate()
    const dir = makeTempMigrationsDir({
      '0001_broken.sql': `NOT VALID SQL AT ALL;`,
    })

    expect(() => runMigrations(db, { migrationsDir: dir, bailOnError: true })).toThrow()

    rmSync(dir, { recursive: true, force: true })
  })

  it('ignores files that do not match NNNN_*.sql', async () => {
    const { runMigrations, db } = await loadMigrate()
    const dir = makeTempMigrationsDir({
      '0001_widgets.sql':       `CREATE TABLE _mig_test_widgets (id INTEGER);`,
      'README.md':              `# not a migration`,
      'notes.txt':              `also not a migration`,
      'no-prefix.sql':          `SELECT 1;`,
      '99_short_prefix.sql':    `SELECT 1;`,  // only 2 digits, ignored
    })

    const results = runMigrations(db, { migrationsDir: dir })
    expect(results).toHaveLength(1)
    expect(results[0]!.filename).toBe('0001_widgets.sql')

    rmSync(dir, { recursive: true, force: true })
  })

  it('pendingMigrations returns only files not yet applied', async () => {
    const { runMigrations, pendingMigrations, db } = await loadMigrate()
    const dir = makeTempMigrationsDir({
      '0001_widgets.sql': `CREATE TABLE _mig_test_widgets (id INTEGER);`,
    })

    // Apply 0001
    runMigrations(db, { migrationsDir: dir })

    // Add a new 0002 that hasn't been applied yet
    writeFileSync(join(dir, '0002_gadgets.sql'), `CREATE TABLE _mig_test_gadgets (id INTEGER);`, 'utf-8')

    expect(pendingMigrations(db, dir)).toEqual(['0002_gadgets.sql'])

    rmSync(dir, { recursive: true, force: true })
  })

  it('records sha256 checksum + applied_at timestamp', async () => {
    const { runMigrations, appliedMigrations, db } = await loadMigrate()
    const dir = makeTempMigrationsDir({
      '0001_widgets.sql': `CREATE TABLE _mig_test_widgets (id INTEGER);`,
    })

    const t0 = Date.now()
    runMigrations(db, { migrationsDir: dir })

    const rows = appliedMigrations(db)
    const ours = rows.find(r => r.filename === '0001_widgets.sql')
    expect(ours).toBeDefined()
    expect(ours!.checksum).toMatch(/^[a-f0-9]{64}$/)  // hex sha256
    expect(ours!.applied_at).toBeGreaterThanOrEqual(t0)

    rmSync(dir, { recursive: true, force: true })
  })

  it('the production migrations dir contains 0001_initial_baseline.sql', async () => {
    // Sanity check that the baseline migration file is shipped.
    const { listMigrationFiles } = await loadMigrate()
    const files = listMigrationFiles()  // default dir
    expect(files).toContain('0001_initial_baseline.sql')
  })
})
