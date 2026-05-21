import type { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

/**
 * Versioned forward-only migration runner.
 *
 * Replaces the scattered `if (!hasColumn) ALTER TABLE ...` calls that
 * lived in db.ts files. Migrations are:
 *  - Numbered files in server/db/migrations/  (e.g. `0001_initial.sql`)
 *  - Applied in lexicographic order
 *  - Tracked in a `schema_migrations` table with checksum + applied_at
 *  - Idempotent: re-running is a no-op
 *  - Refuses to run if a previously-applied file's checksum has changed
 *    (= someone edited a committed migration, which would corrupt deployed dbs)
 *
 * NOTE: every public function takes `db` as a parameter rather than importing
 * the singleton from `../db`. This avoids the circular import that would
 * otherwise form (db.ts → migrate.ts → db.ts) and trip up Vitest's strict
 * ESM loader. The singleton case is just `runMigrations(db, ...)` at the
 * bottom of db.ts.
 */

const __filename = fileURLToPath(import.meta.url)
const __dirname  = dirname(__filename)
const DEFAULT_MIGRATIONS_DIR = join(__dirname, 'migrations')

interface MigrationRow {
  id: string
  filename: string
  checksum: string
  applied_at: number
}

export interface MigrationResult {
  filename: string
  status: 'applied' | 'skipped' | 'error'
  durationMs?: number
  error?: string
}

function ensureTable(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id          TEXT PRIMARY KEY,        -- e.g. "0001"
      filename    TEXT NOT NULL,
      checksum    TEXT NOT NULL,           -- sha256 of file content
      applied_at  INTEGER NOT NULL
    );
  `)
}

function checksumOf(content: string): string {
  return createHash('sha256').update(content).digest('hex')
}

export function listMigrationFiles(dir: string = DEFAULT_MIGRATIONS_DIR): string[] {
  try {
    return readdirSync(dir)
      .filter(f => /^\d{4}_.+\.sql$/.test(f))
      .filter(f => {
        try { return statSync(join(dir, f)).isFile() } catch { return false }
      })
      .sort()
  } catch {
    return []
  }
}

export function appliedMigrations(db: DatabaseSync): MigrationRow[] {
  ensureTable(db)
  return db.prepare(`SELECT id, filename, checksum, applied_at FROM schema_migrations ORDER BY id ASC`).all() as unknown as MigrationRow[]
}

/** Returns the IDs that exist on disk but have not yet been applied. */
export function pendingMigrations(db: DatabaseSync, dir: string = DEFAULT_MIGRATIONS_DIR): string[] {
  const applied = new Set(appliedMigrations(db).map(m => m.filename))
  return listMigrationFiles(dir).filter(f => !applied.has(f))
}

export interface RunOptions {
  /** Throw instead of returning error result on first failure. */
  bailOnError?: boolean
  /** Override the directory holding NNNN_*.sql files. Defaults to ./migrations next to this file. */
  migrationsDir?: string
}

/** Apply all pending migrations in order. Returns a per-file report. */
export function runMigrations(db: DatabaseSync, opts: RunOptions = {}): MigrationResult[] {
  const dir = opts.migrationsDir ?? DEFAULT_MIGRATIONS_DIR
  ensureTable(db)
  const files = listMigrationFiles(dir)
  const applied = appliedMigrations(db)
  const appliedByName = new Map(applied.map(m => [m.filename, m]))
  const results: MigrationResult[] = []

  for (const filename of files) {
    const fullPath = join(dir, filename)
    const content = readFileSync(fullPath, 'utf-8')
    const sum = checksumOf(content)
    const prev = appliedByName.get(filename)

    if (prev) {
      // Already applied — verify checksum integrity
      if (prev.checksum !== sum) {
        const err = `Migration ${filename} has changed since it was applied (checksum mismatch). ` +
                    `Never edit applied migrations — create a new one instead.`
        results.push({ filename, status: 'error', error: err })
        if (opts.bailOnError) throw new Error(err)
        continue
      }
      results.push({ filename, status: 'skipped' })
      continue
    }

    // Apply (wrapped in a transaction for atomicity)
    const id = filename.slice(0, 4)
    const start = Date.now()
    try {
      db.exec('BEGIN')
      db.exec(content)
      db.prepare(`INSERT INTO schema_migrations (id, filename, checksum, applied_at) VALUES (?, ?, ?, ?)`)
        .run(id, filename, sum, Date.now())
      db.exec('COMMIT')
      results.push({ filename, status: 'applied', durationMs: Date.now() - start })
    } catch (err) {
      try { db.exec('ROLLBACK') } catch { /* ignore */ }
      const msg = err instanceof Error ? err.message : String(err)
      results.push({ filename, status: 'error', error: msg, durationMs: Date.now() - start })
      if (opts.bailOnError) throw err
    }
  }

  return results
}
