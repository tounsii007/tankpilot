import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-notif-'))
  process.env.DB_PATH = join(dir, 'notif.db')
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAA'
  process.env.NODE_ENV = 'test'
})

async function makeApp() {
  const { Hono } = await import('hono')
  await import('./db')
  const authRoutes  = (await import('../auth/routes')).default
  const notifRoutes = (await import('./routes')).default
  const { requestId } = await import('../middleware/requestId')
  const app = new Hono()
  app.use('*', requestId)
  app.route('/api/auth',          authRoutes)
  app.route('/api/notifications', notifRoutes)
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
  const email = `n-${Math.random().toString(36).slice(2, 8)}-${Date.now()}@example.com`
  const r = await req(app, 'POST', '/api/auth/register', { body: { email, password: 'StrongPw1!' } })
  return { email, cookies: r.cookies }
}

let app: import('hono').Hono
beforeEach(async () => { app = await makeApp() })

describe('Notifications settings', () => {
  it('returns defaults for new users', async () => {
    const { cookies } = await registerUser(app)
    const r = await req(app, 'GET', '/api/notifications/settings', { cookies })
    expect(r.status).toBe(200)
    expect(r.body.settings.priceAlertEnabled).toBe(true)
    expect(r.body.settings.weeklyReport).toBe(true)
    expect(r.body.settings.quietHours.enabled).toBe(false)
  })

  it('persists updates and round-trips', async () => {
    const { cookies } = await registerUser(app)
    const put = await req(app, 'PUT', '/api/notifications/settings', {
      cookies,
      body: {
        priceAlertEnabled: false,
        weeklyReport: false,
        quietHours: { enabled: true, from: '23:00', to: '06:30' },
      },
    })
    expect(put.status).toBe(200)
    expect(put.body.settings.priceAlertEnabled).toBe(false)
    expect(put.body.settings.quietHours.enabled).toBe(true)
    expect(put.body.settings.quietHours.from).toBe('23:00')

    const get = await req(app, 'GET', '/api/notifications/settings', { cookies })
    expect(get.body.settings.priceAlertEnabled).toBe(false)
    expect(get.body.settings.quietHours.to).toBe('06:30')
  })

  it('rejects bad quiet-hours format', async () => {
    const { cookies } = await registerUser(app)
    const put = await req(app, 'PUT', '/api/notifications/settings', {
      cookies,
      body: { quietHours: { enabled: true, from: '25:00', to: 'whoops' } },
    })
    expect(put.status).toBe(400)
  })
})

describe('Price alerts CRUD', () => {
  const valid = {
    fuelType: 'E10', targetPrice: 1.75, radiusKm: 5, channels: ['push'], enabled: true,
  }

  it('starts empty', async () => {
    const { cookies } = await registerUser(app)
    const r = await req(app, 'GET', '/api/notifications/alerts', { cookies })
    expect(r.status).toBe(200)
    expect(r.body.alerts).toEqual([])
  })

  it('creates a price alert', async () => {
    const { cookies } = await registerUser(app)
    const c = await req(app, 'POST', '/api/notifications/alerts', { cookies, body: { ...valid, label: 'Pendel' } })
    expect(c.status).toBe(201)
    expect(c.body.alert.label).toBe('Pendel')
    expect(c.body.alert.fuelType).toBe('E10')
    expect(c.body.alert.targetPrice).toBe(1.75)
  })

  it('updates an alert', async () => {
    const { cookies } = await registerUser(app)
    const c = await req(app, 'POST', '/api/notifications/alerts', { cookies, body: valid })
    const u = await req(app, 'PATCH', `/api/notifications/alerts/${c.body.alert.id}`, {
      cookies, body: { targetPrice: 1.69, enabled: false },
    })
    expect(u.status).toBe(200)
    expect(u.body.alert.targetPrice).toBe(1.69)
    expect(u.body.alert.enabled).toBe(false)
  })

  it('rejects invalid fuel type', async () => {
    const { cookies } = await registerUser(app)
    const r = await req(app, 'POST', '/api/notifications/alerts', { cookies, body: { ...valid, fuelType: 'X' } })
    expect(r.status).toBe(400)
  })

  it('owner-only access', async () => {
    const a = await registerUser(app)
    const c = await req(app, 'POST', '/api/notifications/alerts', { cookies: a.cookies, body: valid })
    const b = await registerUser(app)
    const u = await req(app, 'PATCH', `/api/notifications/alerts/${c.body.alert.id}`, {
      cookies: b.cookies, body: { targetPrice: 1.5 },
    })
    expect(u.status).toBe(404)
    const d = await req(app, 'DELETE', `/api/notifications/alerts/${c.body.alert.id}`, { cookies: b.cookies })
    expect(d.status).toBe(404)
  })
})

describe('In-app notification feed', () => {
  it('starts empty + 0 unread', async () => {
    const { cookies } = await registerUser(app)
    const r = await req(app, 'GET', '/api/notifications', { cookies })
    expect(r.status).toBe(200)
    expect(r.body.notifications).toEqual([])
    expect(r.body.unreadCount).toBe(0)
  })

  it('seed creates 4 sample notifications', async () => {
    const { cookies } = await registerUser(app)
    const seed = await req(app, 'POST', '/api/notifications/_dev/seed', { cookies })
    expect(seed.body.seeded).toBe(4)
    const list = await req(app, 'GET', '/api/notifications', { cookies })
    expect(list.body.notifications.length).toBe(4)
    expect(list.body.unreadCount).toBe(4)
  })

  it('mark-read decrements unread count', async () => {
    const { cookies } = await registerUser(app)
    await req(app, 'POST', '/api/notifications/_dev/seed', { cookies })
    const list = await req(app, 'GET', '/api/notifications', { cookies })
    const id = list.body.notifications[0].id

    await req(app, 'POST', `/api/notifications/${id}/read`, { cookies })
    const after = await req(app, 'GET', '/api/notifications', { cookies })
    expect(after.body.unreadCount).toBe(3)
    expect(after.body.notifications.find((n: { id: string }) => n.id === id).read).toBe(true)
  })

  it('mark-all-read zeros the counter', async () => {
    const { cookies } = await registerUser(app)
    await req(app, 'POST', '/api/notifications/_dev/seed', { cookies })
    await req(app, 'POST', '/api/notifications/read-all', { cookies })
    const after = await req(app, 'GET', '/api/notifications', { cookies })
    expect(after.body.unreadCount).toBe(0)
  })

  it('delete removes a notification', async () => {
    const { cookies } = await registerUser(app)
    await req(app, 'POST', '/api/notifications/_dev/seed', { cookies })
    const list = await req(app, 'GET', '/api/notifications', { cookies })
    const id = list.body.notifications[0].id
    const d = await req(app, 'DELETE', `/api/notifications/${id}`, { cookies })
    expect(d.status).toBe(200)
    const after = await req(app, 'GET', '/api/notifications', { cookies })
    expect(after.body.notifications.length).toBe(3)
  })

  it('unreadOnly=true filters', async () => {
    const { cookies } = await registerUser(app)
    await req(app, 'POST', '/api/notifications/_dev/seed', { cookies })
    const list = await req(app, 'GET', '/api/notifications', { cookies })
    await req(app, 'POST', `/api/notifications/${list.body.notifications[0].id}/read`, { cookies })
    const unread = await req(app, 'GET', '/api/notifications?unreadOnly=true', { cookies })
    expect(unread.body.notifications.length).toBe(3)
  })
})
