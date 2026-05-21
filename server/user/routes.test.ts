import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-userapi-'))
  process.env.DB_PATH = join(dir, 'user.db')
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAA'
  process.env.NODE_ENV = 'test'
})

async function makeApp() {
  const { Hono } = await import('hono')
  const authRoutes = (await import('../auth/routes')).default
  const userRoutes = (await import('./routes')).default
  await import('./db')
  const { requestId } = await import('../middleware/requestId')
  const app = new Hono()
  app.use('*', requestId)
  app.route('/api/auth', authRoutes)
  app.route('/api/user', userRoutes)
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
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'fetch',
  }
  if (opts.cookies && opts.cookies.size > 0) headers.Cookie = Array.from(opts.cookies, ([k, v]) => `${k}=${v}`).join('; ')
  const res = await app.request(path, {
    method, headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  const ct = res.headers.get('content-type') ?? ''
  return {
    status: res.status,
    body: ct.includes('application/json') ? await res.json() : await res.text(),
    cookies: parseSetCookies(res),
  }
}

async function registerAndLogin(app: import('hono').Hono) {
  const email = `u-${Math.random().toString(36).slice(2, 8)}-${Date.now()}@example.com`
  const reg = await req(app, 'POST', '/api/auth/register', {
    body: { email, password: 'StrongPw1!', fullName: 'Original Name' },
  })
  return { email, cookies: reg.cookies }
}

let app: import('hono').Hono
beforeEach(async () => { app = await makeApp() })

describe('GET /api/user/profile', () => {
  it('returns 401 when not authenticated', async () => {
    const r = await req(app, 'GET', '/api/user/profile')
    expect(r.status).toBe(401)
  })

  it('returns the authenticated user profile', async () => {
    const { email, cookies } = await registerAndLogin(app)
    const r = await req(app, 'GET', '/api/user/profile', { cookies })
    expect(r.status).toBe(200)
    expect(r.body.profile.email).toBe(email)
    expect(r.body.profile.fullName).toBe('Original Name')
    expect(r.body.profile.bio).toBeNull()
  })
})

describe('PATCH /api/user/profile', () => {
  it('updates allowed fields', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'PATCH', '/api/user/profile', {
      cookies,
      body: { fullName: 'New Name', bio: 'Pendler aus München', preferredFuel: 'Diesel', locale: 'fr' },
    })
    expect(r.status).toBe(200)
    expect(r.body.profile.fullName).toBe('New Name')
    expect(r.body.profile.bio).toBe('Pendler aus München')
    expect(r.body.profile.preferredFuel).toBe('Diesel')
    expect(r.body.profile.locale).toBe('fr')
  })

  it('email change marks email_verified=false', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'PATCH', '/api/user/profile', {
      cookies,
      body: { email: `new-${Date.now()}@example.com` },
    })
    expect(r.status).toBe(200)
    expect(r.body.profile.emailVerified).toBe(false)
  })

  it('rejects duplicate email', async () => {
    const a = await registerAndLogin(app)
    const b = await registerAndLogin(app)

    const r = await req(app, 'PATCH', '/api/user/profile', {
      cookies: b.cookies,
      body: { email: a.email },
    })
    expect(r.status).toBe(409)
  })

  it('rejects invalid preferredFuel', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'PATCH', '/api/user/profile', {
      cookies, body: { preferredFuel: 'BANANA' },
    })
    expect(r.status).toBe(400)
  })

  it('phone change clears phone_verified', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'PATCH', '/api/user/profile', {
      cookies, body: { phone: '+49 89 12345' },
    })
    expect(r.status).toBe(200)
    expect(r.body.profile.phone).toBe('+49 89 12345')
    expect(r.body.profile.phoneVerified).toBe(false)
  })

  it('persists theme + accent + locale + currency + unit', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'PATCH', '/api/user/profile', {
      cookies,
      body: {
        theme: 'light',
        accent: 'oklch(0.74 0.18 155)',
        locale: 'fr',
        currency: 'CHF',
        unit: 'gal',
      },
    })
    expect(r.status).toBe(200)
    expect(r.body.profile.theme).toBe('light')
    expect(r.body.profile.accent).toBe('oklch(0.74 0.18 155)')
    expect(r.body.profile.locale).toBe('fr')
    expect(r.body.profile.currency).toBe('CHF')
    expect(r.body.profile.unit).toBe('gal')

    const get = await req(app, 'GET', '/api/user/profile', { cookies })
    expect(get.body.profile.theme).toBe('light')
    expect(get.body.profile.locale).toBe('fr')
  })

  it('rejects invalid theme value', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'PATCH', '/api/user/profile', {
      cookies, body: { theme: 'midnight' },
    })
    expect(r.status).toBe(400)
  })

  it('rejects non-oklch accent strings', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'PATCH', '/api/user/profile', {
      cookies, body: { accent: '#ff0000' },
    })
    expect(r.status).toBe(400)
  })
})

describe('Vehicles CRUD', () => {
  const validVehicle = {
    icon: '🚗', name: 'Test Car', brand: 'VW', model: 'Golf',
    year: 2022, plate: 'M-TP 1', fuel: 'E10', tankSize: 50,
    avgConsumption: 6, color: '#1f2937',
  }

  it('starts empty', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'GET', '/api/user/vehicles', { cookies })
    expect(r.status).toBe(200)
    expect(r.body.vehicles).toEqual([])
  })

  it('creates a vehicle', async () => {
    const { cookies } = await registerAndLogin(app)
    const c = await req(app, 'POST', '/api/user/vehicles', { cookies, body: validVehicle })
    expect(c.status).toBe(201)
    expect(c.body.vehicle.name).toBe('Test Car')
    expect(c.body.vehicle.id).toBeTruthy()

    const list = await req(app, 'GET', '/api/user/vehicles', { cookies })
    expect(list.body.vehicles).toHaveLength(1)
  })

  it('rejects invalid year', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'POST', '/api/user/vehicles', {
      cookies, body: { ...validVehicle, year: 1800 },
    })
    expect(r.status).toBe(400)
  })

  it('rejects invalid fuel type', async () => {
    const { cookies } = await registerAndLogin(app)
    const r = await req(app, 'POST', '/api/user/vehicles', {
      cookies, body: { ...validVehicle, fuel: 'BANANA' },
    })
    expect(r.status).toBe(400)
  })

  it('updates an existing vehicle', async () => {
    const { cookies } = await registerAndLogin(app)
    const c = await req(app, 'POST', '/api/user/vehicles', { cookies, body: validVehicle })
    const id = c.body.vehicle.id

    const u = await req(app, 'PATCH', `/api/user/vehicles/${id}`, {
      cookies, body: { name: 'Renamed', avgConsumption: 7.2 },
    })
    expect(u.status).toBe(200)
    expect(u.body.vehicle.name).toBe('Renamed')
    expect(u.body.vehicle.avgConsumption).toBe(7.2)
  })

  it('cannot update other user vehicles', async () => {
    const a = await registerAndLogin(app)
    const aCar = await req(app, 'POST', '/api/user/vehicles', { cookies: a.cookies, body: validVehicle })
    const aId = aCar.body.vehicle.id

    const b = await registerAndLogin(app)
    const r = await req(app, 'PATCH', `/api/user/vehicles/${aId}`, {
      cookies: b.cookies, body: { name: 'Stolen' },
    })
    expect(r.status).toBe(404)
  })

  it('deletes a vehicle', async () => {
    const { cookies } = await registerAndLogin(app)
    const c = await req(app, 'POST', '/api/user/vehicles', { cookies, body: validVehicle })
    const id = c.body.vehicle.id
    const d = await req(app, 'DELETE', `/api/user/vehicles/${id}`, { cookies })
    expect(d.status).toBe(200)
    const list = await req(app, 'GET', '/api/user/vehicles', { cookies })
    expect(list.body.vehicles).toEqual([])
  })

  it('cannot delete other user vehicles', async () => {
    const a = await registerAndLogin(app)
    const aCar = await req(app, 'POST', '/api/user/vehicles', { cookies: a.cookies, body: validVehicle })
    const b = await registerAndLogin(app)
    const r = await req(app, 'DELETE', `/api/user/vehicles/${aCar.body.vehicle.id}`, { cookies: b.cookies })
    expect(r.status).toBe(404)
  })
})
