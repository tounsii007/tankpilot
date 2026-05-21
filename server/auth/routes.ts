import { Hono } from 'hono'
import { z } from 'zod'
import { getCookie } from 'hono/cookie'
import {
  registerUser, loginWithPassword, logLoginEvent,
  createSession, findSessionByToken, revokeSession, touchSession,
  listActiveSessions, revokeAllSessionsExcept, listLoginEvents,
  findUserById, rowToDto,
} from './users'
import { signAccessToken, REFRESH_TOKEN_TTL_S } from './jwt'
import { setAuthCookies, clearAuthCookies, REFRESH_COOKIE, SESSION_COOKIE } from './cookies'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'

const router = new Hono()

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function clientIp(c: { req: { header: (k: string) => string | undefined } }) {
  return c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    ?? c.req.header('x-real-ip')
    ?? null
}

/* ─── Validation schemas ─────────────────────────────────────────────────── */
const RegisterSchema = z.object({
  email:    z.string().email().max(254),
  password: z.string().min(8).max(128),
  fullName: z.string().min(1).max(100).optional(),
})

const LoginSchema = z.object({
  email:    z.string().email().max(254),
  password: z.string().min(1).max(128),
})

/* ─── POST /api/auth/register ────────────────────────────────────────────── */
router.post('/register',
  rateLimit({ name: 'register', max: 5, windowS: 60 * 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = RegisterSchema.safeParse(body)
    if (!parsed.success) {
      return c.json({ error: 'Eingaben ungültig', issues: parsed.error.flatten() }, 400)
    }

    const ua = c.req.header('user-agent') ?? null
    const ip = clientIp(c)

    const result = await registerUser(parsed.data)
    if (!result.ok || !result.user) {
      logLoginEvent({
        userId: null, email: parsed.data.email, eventType: 'register',
        provider: 'password', success: false,
        failureReason: result.errors?.email ?? result.errors?.password ?? 'invalid',
        userAgent: ua, ip,
      })
      return c.json({ error: 'Registrierung fehlgeschlagen', errors: result.errors }, 409)
    }

    const { sessionId, refreshToken } = createSession({
      userId: result.user.id, userAgent: ua, ip, ttlSeconds: REFRESH_TOKEN_TTL_S,
    })
    const accessToken = await signAccessToken({ sub: result.user.id, email: result.user.email })
    setAuthCookies(c, { accessToken, refreshToken, sessionId })

    logLoginEvent({
      userId: result.user.id, email: result.user.email, eventType: 'register',
      provider: 'password', success: true, userAgent: ua, ip,
    })

    return c.json({ user: result.user }, 201)
  }
)

/* ─── POST /api/auth/login ───────────────────────────────────────────────── */
router.post('/login',
  rateLimit({ name: 'login', max: 10, windowS: 15 * 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = LoginSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

    const ua = c.req.header('user-agent') ?? null
    const ip = clientIp(c)

    const result = await loginWithPassword(parsed.data.email, parsed.data.password)
    if (!result.ok || !result.user) {
      logLoginEvent({
        userId: null, email: parsed.data.email, eventType: 'login_failed',
        provider: 'password', success: false, failureReason: result.reason ?? 'unknown',
        userAgent: ua, ip,
      })
      // Generic message — don't reveal whether email exists
      return c.json({ error: 'Anmeldung fehlgeschlagen. Prüfe E-Mail und Passwort.' }, 401)
    }

    const { sessionId, refreshToken } = createSession({
      userId: result.user.id, userAgent: ua, ip, ttlSeconds: REFRESH_TOKEN_TTL_S,
    })
    const accessToken = await signAccessToken({ sub: result.user.id, email: result.user.email })
    setAuthCookies(c, { accessToken, refreshToken, sessionId })

    logLoginEvent({
      userId: result.user.id, email: result.user.email, eventType: 'login_success',
      provider: 'password', success: true, userAgent: ua, ip,
    })

    return c.json({ user: result.user })
  }
)

/* ─── POST /api/auth/refresh ─────────────────────────────────────────────── */
router.post('/refresh', async (c) => {
  const refreshToken = getCookie(c, REFRESH_COOKIE)
  if (!refreshToken) return c.json({ error: 'Kein Refresh-Token' }, 401)

  const session = findSessionByToken(refreshToken) as { id: string; user_id: string } | null
  if (!session) {
    clearAuthCookies(c)
    return c.json({ error: 'Session ungültig' }, 401)
  }

  const user = findUserById(session.user_id)
  if (!user) {
    clearAuthCookies(c)
    return c.json({ error: 'Konto nicht mehr vorhanden' }, 401)
  }

  touchSession(session.id)
  const accessToken = await signAccessToken({ sub: user.id, email: user.email })
  setAuthCookies(c, { accessToken, refreshToken, sessionId: session.id })

  return c.json({ user: rowToDto(user) })
})

/* ─── POST /api/auth/logout ──────────────────────────────────────────────── */
router.post('/logout', async (c) => {
  const refreshToken = getCookie(c, REFRESH_COOKIE)
  if (refreshToken) {
    const session = findSessionByToken(refreshToken) as { id: string; user_id: string } | null
    if (session) {
      revokeSession(session.id)
      const user = findUserById(session.user_id)
      if (user) {
        logLoginEvent({
          userId: user.id, email: user.email, eventType: 'logout',
          provider: 'password', success: true,
          userAgent: c.req.header('user-agent') ?? null, ip: clientIp(c),
        })
      }
    }
  }
  clearAuthCookies(c)
  return c.json({ ok: true })
})

/* ─── GET /api/auth/me ───────────────────────────────────────────────────── */
router.get('/me', requireAuth, (c) => {
  const user = findUserById(c.get('userId'))
  if (!user) return c.json({ error: 'User nicht gefunden' }, 404)
  return c.json({ user: rowToDto(user) })
})

/* ─── GET /api/auth/sessions ─────────────────────────────────────────────── */
router.get('/sessions', requireAuth, (c) => {
  const currentSid = getCookie(c, SESSION_COOKIE)
  const sessions = listActiveSessions(c.get('userId'), currentSid)
  return c.json({ sessions })
})

/* ─── DELETE /api/auth/sessions/:id ──────────────────────────────────────── */
router.delete('/sessions/:id', requireAuth, (c) => {
  const id = c.req.param('id')
  const userId = c.get('userId')
  const currentSid = getCookie(c, SESSION_COOKIE)
  if (id === currentSid) return c.json({ error: 'Eigene Session kann nicht über diesen Endpoint beendet werden' }, 400)

  // Verify session belongs to this user
  const sessions = listActiveSessions(userId)
  if (!sessions.find(s => s.id === id)) return c.json({ error: 'Session nicht gefunden' }, 404)

  revokeSession(id)
  return c.json({ ok: true })
})

/* ─── POST /api/auth/sessions/revoke-others ──────────────────────────────── */
router.post('/sessions/revoke-others', requireAuth, (c) => {
  const currentSid = getCookie(c, SESSION_COOKIE)
  if (!currentSid) return c.json({ error: 'Keine aktive Session' }, 400)
  revokeAllSessionsExcept(c.get('userId'), currentSid)
  return c.json({ ok: true })
})

/* ─── GET /api/auth/login-history ────────────────────────────────────────── */
router.get('/login-history', requireAuth, (c) => {
  const events = listLoginEvents(c.get('userId'), 100)
  return c.json({ events })
})

export default router
