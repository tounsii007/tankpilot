import { Hono } from 'hono'
import { db } from '../db'
import { pendingMigrations, appliedMigrations } from '../db/migrate'
import { mailerStatus, verifyMailer } from '../auth/mailer'
import { pendingEmailCount } from '../auth/email'

/**
 * Health endpoints:
 *
 *  GET /api/health       → liveness probe (fast, no IO). 200 + { ok: true }
 *  GET /api/health/deep  → readiness/diagnostic probe. Checks DB, mailer,
 *                          migrations, and outbox depth. Returns 200 only
 *                          if every critical check passes, otherwise 503.
 *
 * Callers:
 *   - container orchestrator (liveness)
 *   - uptime monitor / status page (deep)
 *   - admin UI "system status" panel
 */

const app = new Hono()

/** Liveness — answers "is the process running?" Must be cheap. */
app.get('/', (c) => c.json({ ok: true, ts: Date.now() }))

/* ─── Deep / readiness check ─────────────────────────────────────────────── */

interface CheckResult {
  ok: boolean
  reason?: string
  // Each check may attach extra detail keys
  [key: string]: unknown
}

function checkDb(): CheckResult {
  try {
    const row = db.prepare(`SELECT 1 AS one`).get() as { one: number } | undefined
    if (row?.one !== 1) return { ok: false, reason: 'unexpected response' }
    return { ok: true }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'unknown db error' }
  }
}

function checkMigrations(): CheckResult {
  try {
    const pending = pendingMigrations(db)
    const applied = appliedMigrations(db)
    return {
      ok: pending.length === 0,
      reason: pending.length === 0 ? undefined : `${pending.length} pending: ${pending.join(', ')}`,
      pending,
      appliedCount: applied.length,
    }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'unknown migration error' }
  }
}

async function checkMailer(): Promise<CheckResult> {
  try {
    const status = mailerStatus()
    if (status.provider === 'mock') {
      // Mock is "always healthy" — it just writes to DB
      return { ok: true, provider: 'mock', from: status.fromAddress }
    }
    const ready = await verifyMailer()
    return { ok: ready, provider: status.provider, from: status.fromAddress, reason: ready ? undefined : 'verify() failed' }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'unknown mailer error' }
  }
}

function checkOutbox(): CheckResult {
  try {
    const pending = pendingEmailCount()
    // Outbox itself is informational — only fail if pending count is wildly
    // large (suggests the worker is stuck). 1000 is a generous threshold for
    // this project's scale.
    const PENDING_LIMIT = 1000
    return {
      ok: pending < PENDING_LIMIT,
      reason: pending < PENDING_LIMIT ? undefined : `pending=${pending} exceeds limit ${PENDING_LIMIT}`,
      pending,
    }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'unknown outbox error' }
  }
}

app.get('/deep', async (c) => {
  const startedAt = Date.now()

  const [dbCheck, migCheck, mailCheck, outboxCheck] = await Promise.all([
    Promise.resolve(checkDb()),
    Promise.resolve(checkMigrations()),
    checkMailer(),
    Promise.resolve(checkOutbox()),
  ])

  const checks = {
    db:         dbCheck,
    migrations: migCheck,
    mailer:     mailCheck,
    outbox:     outboxCheck,
  }

  // Mailer + outbox are "soft" — degraded but not failing. DB + migrations are critical.
  const criticalOk = dbCheck.ok && migCheck.ok
  const allOk      = criticalOk && mailCheck.ok && outboxCheck.ok

  const mem = process.memoryUsage()
  const body = {
    ok: criticalOk,
    status: allOk ? 'ok' : criticalOk ? 'degraded' : 'fail',
    ts: Date.now(),
    uptimeS: Math.round(process.uptime()),
    durationMs: Date.now() - startedAt,
    version: process.env.npm_package_version ?? '0.0.0',
    nodeEnv: process.env.NODE_ENV ?? 'development',
    memory: {
      rssMb:       Math.round(mem.rss / 1024 / 1024),
      heapUsedMb:  Math.round(mem.heapUsed / 1024 / 1024),
      heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
    },
    checks,
  }

  return c.json(body, criticalOk ? 200 : 503)
})

export default app
