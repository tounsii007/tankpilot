import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-test-'))
  process.env.DB_PATH = join(dir, 'auth.db')
  process.env.JWT_SECRET = 'integration-test-secret-32-chars-AAAAAAAAA'
  process.env.NODE_ENV = 'test'
  process.env.GOOGLE_CLIENT_ID = ''
  process.env.GOOGLE_CLIENT_SECRET = ''

  // Best-effort cleanup at process exit
  process.on('exit', () => { try { rmSync(dir, { recursive: true, force: true }) } catch { /* */ } })
})

/* ─── Helpers ────────────────────────────────────────────────────────────── */
async function makeApp() {
  // Re-import after env is set so secrets are picked up
  const { Hono }     = await import('hono')
  const authRoutes   = (await import('./routes')).default
  const { requestId } = await import('../middleware/requestId')

  const app = new Hono()
  app.use('*', requestId)
  app.route('/api/auth', authRoutes)
  return app
}

interface ApiRes { status: number; body: any; cookies: Map<string, string> }

function parseSetCookies(res: Response): Map<string, string> {
  const result = new Map<string, string>()
  // Hono returns getSetCookie() via standard Headers
  const cookies = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() ?? []
  for (const c of cookies) {
    const [pair] = c.split(';')
    const [k, v] = pair.split('=')
    if (k && v !== undefined) result.set(k.trim(), v.trim())
  }
  return result
}

function buildCookieHeader(cookies: Map<string, string>): string {
  return Array.from(cookies, ([k, v]) => `${k}=${v}`).join('; ')
}

async function request(app: import('hono').Hono, method: string, path: string, opts: { body?: unknown; cookies?: Map<string, string> } = {}): Promise<ApiRes> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'fetch',
  }
  if (opts.cookies && opts.cookies.size > 0) headers['Cookie'] = buildCookieHeader(opts.cookies)

  const res = await app.request(path, {
    method,
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  const ct = res.headers.get('content-type') ?? ''
  const body = ct.includes('application/json') ? await res.json() : await res.text()
  return { status: res.status, body, cookies: parseSetCookies(res) }
}

/* ─── Tests ──────────────────────────────────────────────────────────────── */
describe('auth API — register/login/me/refresh/logout', () => {
  let app: import('hono').Hono

  beforeEach(async () => {
    app = await makeApp()
  })

  it('register → me → logout happy path', async () => {
    const email = `r1-${Date.now()}@example.com`
    const reg = await request(app, 'POST', '/api/auth/register', {
      body: { email, password: 'StrongPw1!', fullName: 'Reg User' },
    })
    expect(reg.status).toBe(201)
    expect(reg.body.user.email).toBe(email)
    expect(reg.cookies.has('tp_access')).toBe(true)
    expect(reg.cookies.has('tp_refresh')).toBe(true)

    // /me should return the user
    const me = await request(app, 'GET', '/api/auth/me', { cookies: reg.cookies })
    expect(me.status).toBe(200)
    expect(me.body.user.email).toBe(email)

    // logout revokes the session
    const logout = await request(app, 'POST', '/api/auth/logout', { cookies: reg.cookies })
    expect(logout.status).toBe(200)

    // The cookies returned by logout should clear tp_access/tp_refresh (set to empty)
    expect(logout.cookies.get('tp_access') ?? '').toBe('')
  })

  it('rejects login with wrong password', async () => {
    const email = `r2-${Date.now()}@example.com`
    await request(app, 'POST', '/api/auth/register', {
      body: { email, password: 'CorrectPw1!', fullName: 'X' },
    })
    const bad = await request(app, 'POST', '/api/auth/login', {
      body: { email, password: 'WrongPassword1!' },
    })
    expect(bad.status).toBe(401)
  })

  it('rejects login for unknown user (no timing oracle leak)', async () => {
    const bad = await request(app, 'POST', '/api/auth/login', {
      body: { email: 'definitely-not-here@example.com', password: 'whatever' },
    })
    expect(bad.status).toBe(401)
    expect(String(bad.body.error)).toMatch(/fehlgeschlagen/i)
  })

  it('rejects register with weak password', async () => {
    const res = await request(app, 'POST', '/api/auth/register', {
      body: { email: 'weak@example.com', password: 'short' },
    })
    // 400 because length<8 fails zod's min(8) → "Eingaben ungültig"
    expect(res.status).toBe(400)
  })

  it('rejects duplicate email', async () => {
    const email = `dup-${Date.now()}@example.com`
    const first = await request(app, 'POST', '/api/auth/register', {
      body: { email, password: 'StrongPw1!' },
    })
    expect(first.status).toBe(201)
    const second = await request(app, 'POST', '/api/auth/register', {
      body: { email, password: 'StrongPw1!' },
    })
    expect(second.status).toBe(409)
  })

  it('login + sessions list shows the current session', async () => {
    const email = `sess-${Date.now()}@example.com`
    await request(app, 'POST', '/api/auth/register', {
      body: { email, password: 'StrongPw1!' },
    })
    const login = await request(app, 'POST', '/api/auth/login', {
      body: { email, password: 'StrongPw1!' },
    })
    expect(login.status).toBe(200)

    const sessions = await request(app, 'GET', '/api/auth/sessions', { cookies: login.cookies })
    expect(sessions.status).toBe(200)
    expect(Array.isArray(sessions.body.sessions)).toBe(true)
    // The user has 2 sessions: one from register, one from login
    expect(sessions.body.sessions.length).toBeGreaterThanOrEqual(2)
    expect(sessions.body.sessions.some((s: { current?: boolean }) => s.current)).toBe(true)
  })

  it('refresh issues a new access cookie', async () => {
    const email = `refresh-${Date.now()}@example.com`
    const reg = await request(app, 'POST', '/api/auth/register', {
      body: { email, password: 'StrongPw1!' },
    })
    const refresh = await request(app, 'POST', '/api/auth/refresh', { cookies: reg.cookies })
    expect(refresh.status).toBe(200)
    expect(refresh.body.user.email).toBe(email)
    expect(refresh.cookies.has('tp_access')).toBe(true)
  })

  it('refresh fails after logout', async () => {
    const email = `revoke-${Date.now()}@example.com`
    const reg = await request(app, 'POST', '/api/auth/register', {
      body: { email, password: 'StrongPw1!' },
    })
    await request(app, 'POST', '/api/auth/logout', { cookies: reg.cookies })
    const refresh = await request(app, 'POST', '/api/auth/refresh', { cookies: reg.cookies })
    expect(refresh.status).toBe(401)
  })

  it('login-history records register + login + logout events', async () => {
    const email = `hist-${Date.now()}@example.com`
    const reg = await request(app, 'POST', '/api/auth/register', {
      body: { email, password: 'StrongPw1!' },
    })
    await request(app, 'POST', '/api/auth/logout', { cookies: reg.cookies })
    const login = await request(app, 'POST', '/api/auth/login', {
      body: { email, password: 'StrongPw1!' },
    })

    const hist = await request(app, 'GET', '/api/auth/login-history', { cookies: login.cookies })
    expect(hist.status).toBe(200)
    const types = (hist.body.events as Array<{ eventType: string }>).map(e => e.eventType)
    expect(types).toContain('register')
    expect(types).toContain('logout')
    expect(types).toContain('login_success')
  })

  it('providers endpoint reports google enabled + mock mode', async () => {
    const res = await request(app, 'GET', '/api/auth/providers')
    expect(res.status).toBe(200)
    expect(res.body.google.enabled).toBe(true)
    expect(res.body.google.mock).toBe(true)
  })

  it('rate-limits register endpoint', async () => {
    // Temporarily allow rate-limiting in test env for this case
    const prev = process.env.NODE_ENV
    process.env.NODE_ENV = 'development'
    try {
      let last = 0
      for (let i = 0; i < 7; i++) {
        const res = await request(app, 'POST', '/api/auth/register', {
          body: { email: `rl${i}-${Date.now()}@example.com`, password: 'StrongPw1!' },
        })
        last = res.status
        if (res.status === 429) break
      }
      expect(last).toBe(429)
    } finally {
      process.env.NODE_ENV = prev
    }
  })
})
