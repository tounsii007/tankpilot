/*
 * Core authentication endpoints: register, login (with MFA challenge),
 * MFA challenge verification, refresh, logout and the /me lookup.
 * Owns the password-credential lifecycle for an active session.
 */

import { Hono } from 'hono'
import { z } from 'zod'
import { getCookie } from 'hono/cookie'
import {
  registerUser, loginWithPassword, logLoginEvent,
  createSession, findSessionByToken, revokeSession, touchSession,
  findUserById, rowToDto,
} from '../users'
import { signAccessToken, REFRESH_TOKEN_TTL_S } from '../jwt'
import { setAuthCookies, clearAuthCookies, REFRESH_COOKIE } from '../cookies'
import { requireAuth } from '../../middleware/auth'
import { rateLimit } from '../../middleware/rateLimit'
import { issueEmailVerification } from '../tokens'
import {
  isTwoFactorEnabled, verifyTwoFactor,
  createMfaChallenge, consumeMfaChallenge,
} from '../twofa'
import { FRONT_BASE, clientIp } from './_shared'

const router = new Hono()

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

    // Fire off email verification (non-blocking — failure here doesn't fail register)
    try {
      issueEmailVerification({
        userId: result.user.id,
        verifyUrlBase: `${FRONT_BASE}/verify-email`,
      })
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[issue verify]', err)
    }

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

    // If 2FA is enabled, return an MFA challenge instead of issuing a session
    if (isTwoFactorEnabled(result.user.id)) {
      const challengeToken = createMfaChallenge(result.user.id)
      logLoginEvent({
        userId: result.user.id, email: result.user.email, eventType: 'login_success',
        provider: 'password', success: true, failureReason: 'mfa_pending',
        userAgent: ua, ip,
      })
      return c.json({
        requiresMfa: true,
        mfaToken: challengeToken,
      })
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

/* ─── POST /api/auth/login/mfa ───────────────────────────────────────────── */
const MfaVerifySchema = z.object({
  mfaToken: z.string().min(8).max(128),
  code:     z.string().min(6).max(20),
})

router.post('/login/mfa',
  rateLimit({ name: 'mfa-verify', max: 20, windowS: 15 * 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = MfaVerifySchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

    const challenge = consumeMfaChallenge(parsed.data.mfaToken)
    if (!challenge) return c.json({ error: 'Challenge abgelaufen oder ungültig' }, 401)

    const verify = verifyTwoFactor(challenge.userId, parsed.data.code)
    if (!verify.ok) {
      const user = findUserById(challenge.userId)
      logLoginEvent({
        userId: challenge.userId,
        email: user?.email ?? '',
        eventType: 'login_failed',
        provider: 'password',
        success: false,
        failureReason: 'invalid_2fa_code',
        userAgent: c.req.header('user-agent') ?? null,
        ip: clientIp(c),
      })
      return c.json({ error: 'Code ungültig' }, 401)
    }

    const user = findUserById(challenge.userId)
    if (!user) return c.json({ error: 'User nicht gefunden' }, 404)

    const { sessionId, refreshToken } = createSession({
      userId: user.id,
      userAgent: c.req.header('user-agent') ?? null,
      ip: clientIp(c),
      ttlSeconds: REFRESH_TOKEN_TTL_S,
    })
    const accessToken = await signAccessToken({ sub: user.id, email: user.email })
    setAuthCookies(c, { accessToken, refreshToken, sessionId })

    return c.json({
      user: rowToDto(user),
      usedBackupCode: verify.usedBackupCode === true,
    })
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

export default router
