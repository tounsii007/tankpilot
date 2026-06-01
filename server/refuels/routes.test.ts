import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-refuels-'))
  process.env.DB_PATH = join(dir, 'refuels.db')
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAA'
  process.env.NODE_ENV = 'test'
})

async function makeApp() {
  const { Hono } = await import('hono')
  // Initialize user/vehicles schema BEFORE refuels (FK)
  await import('../user/db')
  await import('./db')
  const authRoutes   = (await import('../auth/routes')).default
  const userRoutes   = (await import('../user/routes')).default
  const refuelRoutes = (await import('./routes')).default
  const { requestId } = await import('../middleware/requestId')
  const app = new Hono()
  app.use('*', requestId)
  app.route('/api/auth',    authRoutes)
  app.route('/api/user',    userRoutes)
  app.route('/api/refuels', refuelRoutes)
  return app
}

interface Res { status: number; body: any; cookies: Map<string, string> }
function parseSetCookies(res: Response): Map<string, string> {
  const result = new Map<string, string>()
  const cookies = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() ?? []
  for (const c of cookies) {
    const [pair] = c.split(';')
    const [k, v] = pair.split('=')
    if (k && v !== undefined) result.set(k.trim(), v.trim())
  }
  return result
}
async function req(app: import('hono').Hono, method: string, path: string, opts: { body?: unknown; cookies?: Map<string, string> } = {}): Promise<Res> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }
  if (opts.cookies && opts.cookies.size > 0) headers.Cookie = Array.from(opts.cookies, ([k, v]) => `${k}=${v}`).join('; ')
  const res = await app.request(path, { method, headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
  const ct = res.headers.get('content-type') ?? ''
  return {
    status: res.status,
    body: ct.includes('application/json') ? await res.json() : await res.text(),
    cookies: parseSetCookies(res),
  }
}
async function registerUser(app: import('hono').Hono) {
  const email = `r-${Math.random().toString(36).slice(2, 8)}-${Date.now()}@example.com`
  const reg = await req(app, 'POST', '/api/auth/register', {
    body: { email, password: 'StrongPw1!' },
  })
  return { email, cookies: reg.cookies }
}

let app: import('hono').Hono
beforeEach(async () => { app = await makeApp() })

describe('Refuels API', () => {
  it('requires authentication', async () => {
    const r = await req(app, 'GET', '/api/refuels')
    expect(r.status).toBe(401)
  })

  it('starts empty', async () => {
    const { cookies } = await registerUser(app)
    const r = await req(app, 'GET', '/api/refuels', { cookies })
    expect(r.status).toBe(200)
    expect(r.body.refuels).toEqual([])
  })

  it('creates a refuel and computes total_cost server-side', async () => {
    const { cookies } = await registerUser(app)
    const c = await req(app, 'POST', '/api/refuels', {
      cookies,
      body: { fuelType: 'E10', liters: 42.5, pricePerLiter: 1.789, stationName: 'ARAL', refueledAt: Date.now() - 3600_000 },
    })
    expect(c.status).toBe(201)
    expect(c.body.refuel.totalCost).toBeCloseTo(42.5 * 1.789, 2)
    expect(c.body.refuel.fuelType).toBe('E10')
  })

  it('rejects invalid fuel type', async () => {
    const { cookies } = await registerUser(app)
    const c = await req(app, 'POST', '/api/refuels', {
      cookies, body: { fuelType: 'BANANA', liters: 10, pricePerLiter: 1 },
    })
    expect(c.status).toBe(400)
  })

  it('rejects vehicleId that belongs to someone else', async () => {
    const a = await registerUser(app)
    const aCar = await req(app, 'POST', '/api/user/vehicles', {
      cookies: a.cookies,
      body: { icon: '🚗', name: 'X', brand: 'V', model: 'Y', year: 2023, fuel: 'E10', tankSize: 50, avgConsumption: 6, color: '#1f2937' },
    })
    const b = await registerUser(app)
    const r = await req(app, 'POST', '/api/refuels', {
      cookies: b.cookies,
      body: { vehicleId: aCar.body.vehicle.id, fuelType: 'E10', liters: 10, pricePerLiter: 1.8 },
    })
    expect(r.status).toBe(404)
  })

  it('deletes a refuel', async () => {
    const { cookies } = await registerUser(app)
    const c = await req(app, 'POST', '/api/refuels', {
      cookies, body: { fuelType: 'E10', liters: 20, pricePerLiter: 1.7 },
    })
    const d = await req(app, 'DELETE', `/api/refuels/${c.body.refuel.id}`, { cookies })
    expect(d.status).toBe(200)
    const list = await req(app, 'GET', '/api/refuels', { cookies })
    expect(list.body.refuels).toEqual([])
  })

  it('cannot delete other user refuels', async () => {
    const a = await registerUser(app)
    const aRefuel = await req(app, 'POST', '/api/refuels', {
      cookies: a.cookies, body: { fuelType: 'E10', liters: 10, pricePerLiter: 1.8 },
    })
    const b = await registerUser(app)
    const r = await req(app, 'DELETE', `/api/refuels/${aRefuel.body.refuel.id}`, { cookies: b.cookies })
    expect(r.status).toBe(404)
  })

  it('stats returns zeros for new users', async () => {
    const { cookies } = await registerUser(app)
    const s = await req(app, 'GET', '/api/refuels/stats', { cookies })
    expect(s.status).toBe(200)
    expect(s.body.currentMonth.totalCost).toBe(0)
    expect(s.body.currentMonth.refuelCount).toBe(0)
    expect(s.body.co2EstimateKg).toBe(0)
  })

  it('stats aggregates correctly after refuels', async () => {
    const { cookies } = await registerUser(app)
    // Both refuels must land in the *current* calendar month, since the stats
    // endpoint buckets `currentMonth` from the 1st-of-month to now. Anchoring
    // the second refuel to `now - 24h` made this flaky on the 1st of a month
    // (the prior day falls into the previous month). Use `now` for both — the
    // 24h gap is irrelevant to what this test asserts (the per-month sum).
    const now = Date.now()
    await req(app, 'POST', '/api/refuels', { cookies, body: { fuelType: 'E10', liters: 50, pricePerLiter: 1.8, refueledAt: now } })
    await req(app, 'POST', '/api/refuels', { cookies, body: { fuelType: 'E10', liters: 30, pricePerLiter: 1.7, refueledAt: now } })
    const s = await req(app, 'GET', '/api/refuels/stats', { cookies })
    expect(s.status).toBe(200)
    expect(s.body.currentMonth.totalLiters).toBeCloseTo(80, 1)
    expect(s.body.currentMonth.refuelCount).toBe(2)
    expect(s.body.fuelSplit[0].name).toBe('E10')
  })

  it('returns the last N refuels (default sort: newest first)', async () => {
    const { cookies } = await registerUser(app)
    const now = Date.now()
    await req(app, 'POST', '/api/refuels', { cookies, body: { fuelType: 'E10', liters: 10, pricePerLiter: 1.7, stationName: 'Old',    refueledAt: now - 7 * 86400_000 } })
    await req(app, 'POST', '/api/refuels', { cookies, body: { fuelType: 'E10', liters: 20, pricePerLiter: 1.8, stationName: 'Newest', refueledAt: now } })
    const list = await req(app, 'GET', '/api/refuels', { cookies })
    expect(list.body.refuels[0].stationName).toBe('Newest')
    expect(list.body.refuels[1].stationName).toBe('Old')
  })
})
