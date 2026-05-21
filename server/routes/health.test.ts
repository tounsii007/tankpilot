import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-health-'))
  process.env.DB_PATH = join(dir, 'health.db')
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAA'
  process.env.NODE_ENV = 'test'
})

async function makeApp() {
  const { Hono } = await import('hono')
  const healthRoutes = (await import('./health')).default
  await import('../db')  // ensure schema ready
  const app = new Hono()
  app.route('/api/health', healthRoutes)
  return app
}

let app: import('hono').Hono
beforeEach(async () => { app = await makeApp() })

describe('GET /api/health', () => {
  it('returns 200 + { ok: true }', async () => {
    const res = await app.request('/api/health')
    expect(res.status).toBe(200)
    const body = await res.json() as { ok: boolean; ts: number }
    expect(body.ok).toBe(true)
    expect(typeof body.ts).toBe('number')
  })
})

describe('GET /api/health/deep', () => {
  it('returns 200 + status=ok when everything healthy', async () => {
    const res = await app.request('/api/health/deep')
    expect(res.status).toBe(200)
    const body = await res.json() as {
      ok: boolean
      status: string
      ts: number
      uptimeS: number
      durationMs: number
      version: string
      nodeEnv: string
      memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number }
      checks: {
        db: { ok: boolean }
        migrations: { ok: boolean; appliedCount: number; pending: string[] }
        mailer: { ok: boolean; provider: string }
        outbox: { ok: boolean; pending: number }
      }
    }
    expect(body.ok).toBe(true)
    expect(body.status).toBe('ok')
    expect(body.checks.db.ok).toBe(true)
    expect(body.checks.migrations.ok).toBe(true)
    expect(body.checks.migrations.pending).toEqual([])
    expect(body.checks.migrations.appliedCount).toBeGreaterThanOrEqual(1)  // 0001_initial_baseline
    expect(body.checks.mailer.ok).toBe(true)
    expect(body.checks.mailer.provider).toBe('mock')  // no SMTP env set in test
    expect(body.checks.outbox.ok).toBe(true)
    expect(typeof body.checks.outbox.pending).toBe('number')
    expect(body.memory.rssMb).toBeGreaterThan(0)
    expect(body.nodeEnv).toBe('test')
  })

  it('reports duration + uptime', async () => {
    const res = await app.request('/api/health/deep')
    const body = await res.json() as { uptimeS: number; durationMs: number }
    expect(body.uptimeS).toBeGreaterThanOrEqual(0)
    expect(body.durationMs).toBeGreaterThanOrEqual(0)
    expect(body.durationMs).toBeLessThan(5000)  // should be fast
  })

  it('includes memory snapshot in megabytes', async () => {
    const res = await app.request('/api/health/deep')
    const body = await res.json() as { memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number } }
    expect(body.memory.rssMb).toBeGreaterThan(0)
    expect(body.memory.heapUsedMb).toBeGreaterThan(0)
    expect(body.memory.heapTotalMb).toBeGreaterThanOrEqual(body.memory.heapUsedMb)
  })
})
