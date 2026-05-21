import { Hono } from 'hono'
import { z } from 'zod'
import { getCookie } from 'hono/cookie'
import {
  registerUser, loginWithPassword, logLoginEvent,
  createSession, findSessionByToken, revokeSession, touchSession,
  listActiveSessions, revokeAllSessionsExcept, listLoginEvents,
  findUserById, rowToDto, upsertOAuthUser,
} from './users'
import { signAccessToken, REFRESH_TOKEN_TTL_S } from './jwt'
import { setAuthCookies, clearAuthCookies, REFRESH_COOKIE, SESSION_COOKIE } from './cookies'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import {
  GOOGLE_MOCK_MODE, generateCodeVerifier, codeChallengeS256,
  storeOAuthState, consumeOAuthState, buildGoogleAuthorizeUrl,
  exchangeCodeForProfile, type GoogleProfile,
} from './google'
import { randomToken } from './hash'
import { issuePasswordReset, consumePasswordReset, issueEmailVerification, consumeEmailVerification } from './tokens'
import { listRecentEmails } from './email'
import {
  isTwoFactorEnabled, startTwoFactorEnrollment, confirmAndEnableTwoFactor,
  disableTwoFactor, verifyTwoFactor, regenerateBackupCodes,
  createMfaChallenge, consumeMfaChallenge,
} from './twofa'

const router = new Hono()

const FRONT_BASE = process.env.WEB_ORIGIN ?? 'http://localhost:5173'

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

/* ─── GET /api/auth/sessions ─────────────────────────────────────────────── */
router.get('/sessions', requireAuth, (c) => {
  const currentSid = getCookie(c, SESSION_COOKIE)
  const sessions = listActiveSessions(c.get('userId'), currentSid)
  return c.json({ sessions })
})

/* ─── DELETE /api/auth/sessions/:id ──────────────────────────────────────── */
router.delete('/sessions/:id', requireAuth, (c) => {
  const id = c.req.param('id')
  if (!id) return c.json({ error: 'ID erforderlich' }, 400)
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

/* ─── OAuth: Google ──────────────────────────────────────────────────────── */
const POST_LOGIN_REDIRECT = '/dashboard'

const FRONTEND_ORIGIN = process.env.WEB_ORIGIN ?? 'http://localhost:5173'

// 1) GET /api/auth/google — start the flow (frontend redirects user here)
router.get('/google', (c) => {
  const state = randomToken(24)
  const codeVerifier = generateCodeVerifier()
  const redirectTo = c.req.query('redirect') ?? POST_LOGIN_REDIRECT
  storeOAuthState({ state, codeVerifier, redirectTo })
  const url = buildGoogleAuthorizeUrl({ state, codeChallenge: codeChallengeS256(codeVerifier) })
  return c.redirect(url)
})

// 1b) Mock-only authorization page (dev) — shows account picker, posts back with profile
router.get('/google/mock', (c) => {
  if (!GOOGLE_MOCK_MODE) return c.json({ error: 'Mock disabled' }, 403)
  const state = c.req.query('state') ?? ''
  const cb = `/api/auth/google/callback`
  const accounts: GoogleProfile[] = [
    { sub: 'mock-1', email: 'demo@gmail.com',  email_verified: true, name: 'Demo User',  picture: 'https://api.dicebear.com/9.x/initials/svg?seed=Demo+User' },
    { sub: 'mock-2', email: 'sarah@gmail.com', email_verified: true, name: 'Sarah Klein', picture: 'https://api.dicebear.com/9.x/initials/svg?seed=Sarah+Klein' },
    { sub: 'mock-3', email: 'max@gmail.com',   email_verified: true, name: 'Max Müller',  picture: 'https://api.dicebear.com/9.x/initials/svg?seed=Max+Mueller' },
  ]

  const items = accounts.map(a => {
    const code = Buffer.from(JSON.stringify(a)).toString('base64url')
    const href = `${cb}?state=${encodeURIComponent(state)}&code=${encodeURIComponent(code)}`
    const initials = (a.name ?? a.email).split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase()
    return `
      <a href="${href}" class="account">
        <span class="avatar">${initials}</span>
        <span class="meta">
          <span class="name">${a.name ?? a.email}</span>
          <span class="email">${a.email}</span>
        </span>
        <span class="arrow">→</span>
      </a>
    `
  }).join('')

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Sign in with Google (Mock)</title>
<style>
  :root { color-scheme: light dark; }
  body { font-family: -apple-system, system-ui, sans-serif; background: linear-gradient(135deg, #1a1a2e, #0f0f1e); min-height: 100vh; margin: 0; display: flex; align-items: center; justify-content: center; padding: 20px; }
  .card { background: #fff; color: #202124; border-radius: 14px; padding: 32px; max-width: 420px; width: 100%; box-shadow: 0 24px 64px rgba(0,0,0,.35); }
  h1 { font-size: 20px; margin: 0 0 6px; font-weight: 500; }
  p { margin: 0 0 24px; color: #5f6368; font-size: 14px; }
  .badge { display: inline-block; background: #fef3c7; color: #92400e; font-size: 11px; padding: 4px 8px; border-radius: 4px; margin-bottom: 16px; font-weight: 600; }
  .account { display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 10px; text-decoration: none; color: inherit; cursor: pointer; }
  .account:hover { background: #f1f3f4; }
  .avatar { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg,#4285F4,#34A853); color: #fff; font-weight: 600; font-size: 13px; flex-shrink: 0; }
  .meta { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .name { font-size: 14px; }
  .email { font-size: 12px; color: #5f6368; }
  .arrow { color: #5f6368; }
  .logo { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
  .logo svg { width: 24px; height: 24px; }
</style></head>
<body>
  <div class="card">
    <div class="logo">
      <svg viewBox="0 0 18 18"><g><path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/><path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"/><path fill="#FBBC05" d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z"/><path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"/></g></svg>
      <span style="font-size:14px;color:#5f6368;">Sign in with Google</span>
    </div>
    <div class="badge">MOCK MODE — DEV ONLY</div>
    <h1>Choose an account</h1>
    <p>to continue to TankPilot</p>
    <div>${items}</div>
    <p style="margin-top:24px;font-size:12px;color:#80868b;">
      Set <code>GOOGLE_CLIENT_ID</code> + <code>GOOGLE_CLIENT_SECRET</code> in <code>.env</code> for real Google OAuth.
    </p>
  </div>
</body>
</html>`
  return c.html(html)
})

// 2) GET /api/auth/google/callback — Google → us
router.get('/google/callback', async (c) => {
  const code  = c.req.query('code')
  const state = c.req.query('state')
  const error = c.req.query('error')

  if (error) {
    return c.redirect(`${FRONTEND_ORIGIN}/login?error=${encodeURIComponent(error)}`)
  }
  if (!code || !state) {
    return c.redirect(`${FRONTEND_ORIGIN}/login?error=missing_params`)
  }

  const stored = consumeOAuthState(state)
  if (!stored) {
    return c.redirect(`${FRONTEND_ORIGIN}/login?error=invalid_state`)
  }

  let profile: GoogleProfile
  try {
    profile = await exchangeCodeForProfile({ code, codeVerifier: stored.codeVerifier })
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') console.error('[google oauth]', err)
    return c.redirect(`${FRONTEND_ORIGIN}/login?error=oauth_failed`)
  }

  const ua = c.req.header('user-agent') ?? null
  const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    ?? c.req.header('x-real-ip') ?? null

  const user = upsertOAuthUser({
    provider:  'google',
    subject:   profile.sub,
    email:     profile.email,
    fullName:  profile.name ?? null,
    avatarUrl: profile.picture ?? null,
    verified:  profile.email_verified,
  })

  const { sessionId, refreshToken } = createSession({
    userId: user.id, userAgent: ua, ip, ttlSeconds: REFRESH_TOKEN_TTL_S,
  })
  const accessToken = await signAccessToken({ sub: user.id, email: user.email })
  setAuthCookies(c, { accessToken, refreshToken, sessionId })

  logLoginEvent({
    userId: user.id, email: user.email, eventType: 'oauth_login',
    provider: 'google', success: true, userAgent: ua, ip,
  })

  const dest = stored.redirectTo && stored.redirectTo.startsWith('/')
    ? stored.redirectTo : POST_LOGIN_REDIRECT
  return c.redirect(`${FRONTEND_ORIGIN}${dest}`)
})

// 3) GET /api/auth/providers — frontend asks: which OAuth providers are enabled?
router.get('/providers', (c) => {
  return c.json({
    google: { enabled: true, mock: GOOGLE_MOCK_MODE },
  })
})

/* ─── Password reset ─────────────────────────────────────────────────────── */
const ForgotSchema = z.object({ email: z.string().email().max(254) })

router.post('/forgot-password',
  rateLimit({ name: 'forgot', max: 5, windowS: 60 * 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = ForgotSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

    const result = issuePasswordReset({
      email: parsed.data.email,
      resetUrlBase: `${FRONT_BASE}/reset-password`,
    })

    // Always 200 — don't reveal whether the email is registered.
    // In dev we surface the token so the UI can show a "Show last reset link" helper.
    return c.json({
      ok: true,
      message: 'Wenn ein Konto mit dieser E-Mail existiert, haben wir eine Anleitung verschickt.',
      ...(result.tokenForDev ? { _dev_token: result.tokenForDev } : {}),
    })
  }
)

const ResetSchema = z.object({
  token:       z.string().min(8).max(128),
  newPassword: z.string().min(8).max(128),
})

router.post('/reset-password',
  rateLimit({ name: 'reset', max: 10, windowS: 60 * 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = ResetSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

    const result = await consumePasswordReset(parsed.data)
    if (!result.ok) {
      const messages: Record<string, string> = {
        invalid:        'Reset-Link ungültig.',
        expired:        'Reset-Link abgelaufen. Bitte einen neuen anfordern.',
        used:           'Reset-Link wurde bereits verwendet.',
        weak_password:  result.passwordReasons?.join(', ') ?? 'Passwort zu schwach.',
      }
      return c.json({ error: messages[result.reason] ?? result.reason, reason: result.reason }, 400)
    }

    logLoginEvent({
      userId: result.userId, email: result.email, eventType: 'login_success',
      provider: 'password', success: true,
      failureReason: 'password_reset',
      userAgent: c.req.header('user-agent') ?? null, ip: clientIp(c),
    })

    return c.json({ ok: true })
  }
)

/* ─── Email verification ─────────────────────────────────────────────────── */
const VerifyTokenSchema = z.object({ token: z.string().min(8).max(128) })

router.get('/verify-email', (c) => {
  const token = c.req.query('token') ?? ''
  if (!token) return c.json({ error: 'Token fehlt' }, 400)
  const result = consumeEmailVerification(token)
  if (!result.ok) {
    const messages: Record<string, string> = {
      invalid: 'Bestätigungs-Link ungültig.',
      expired: 'Bestätigungs-Link abgelaufen.',
      used:    'Bestätigungs-Link wurde bereits verwendet.',
    }
    return c.json({ error: messages[result.reason], reason: result.reason }, 400)
  }
  return c.json({ ok: true, email: result.email })
})

router.post('/verify-email', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = VerifyTokenSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)
  const result = consumeEmailVerification(parsed.data.token)
  if (!result.ok) return c.json({ error: 'Bestätigung fehlgeschlagen', reason: result.reason }, 400)
  return c.json({ ok: true, email: result.email })
})

router.post('/resend-verification',
  requireAuth,
  rateLimit({ name: 'resend-verify', max: 3, windowS: 60 * 60 }),
  (c) => {
    const userId = c.get('userId')
    const result = issueEmailVerification({
      userId,
      verifyUrlBase: `${FRONT_BASE}/verify-email`,
    })
    if (!result.ok) {
      return c.json({ error: result.reason }, 400)
    }
    return c.json({
      ok: true,
      ...(result.tokenForDev ? { _dev_token: result.tokenForDev } : {}),
    })
  }
)

/* ─── DEV-only: last-emails helper for the in-app "show last link" banner ─ */
router.get('/_dev/recent-emails', requireAuth, (c) => {
  if (process.env.NODE_ENV === 'production') return c.json({ error: 'Not available' }, 404)
  const emails = listRecentEmails(c.get('userEmail'), 5)
  return c.json({ emails })
})

/* ─── 2FA management ─────────────────────────────────────────────────────── */
router.get('/2fa/status', requireAuth, (c) => {
  return c.json({ enabled: isTwoFactorEnabled(c.get('userId')) })
})

router.post('/2fa/setup',
  requireAuth,
  rateLimit({ name: '2fa-setup', max: 5, windowS: 60 * 10 }),
  async (c) => {
    try {
      const result = await startTwoFactorEnrollment(c.get('userId'))
      return c.json(result)
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : '2FA-Setup fehlgeschlagen' }, 400)
    }
  }
)

const TwoFaCodeSchema = z.object({ code: z.string().min(6).max(20) })

router.post('/2fa/enable', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = TwoFaCodeSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

  const r = confirmAndEnableTwoFactor(c.get('userId'), parsed.data.code)
  if (!r.ok) {
    const messages: Record<string, string> = {
      no_enrollment:    'Bitte zuerst /2fa/setup aufrufen',
      expired:          'Setup abgelaufen, bitte erneut starten',
      invalid_code:     'Code ungültig — prüfe deine Authenticator-App',
      already_enabled:  '2FA ist bereits aktiviert',
    }
    return c.json({ error: messages[r.reason ?? ''] ?? r.reason, reason: r.reason }, 400)
  }
  return c.json({ ok: true, backupCodes: r.backupCodes })
})

router.post('/2fa/disable', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = TwoFaCodeSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)
  const r = disableTwoFactor(c.get('userId'), parsed.data.code)
  if (!r.ok) return c.json({ error: 'Deaktivierung fehlgeschlagen', reason: r.reason }, 400)
  return c.json({ ok: true })
})

router.post('/2fa/regenerate-backup-codes', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = TwoFaCodeSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)
  const r = regenerateBackupCodes(c.get('userId'), parsed.data.code)
  if (!r.ok) return c.json({ error: 'Code ungültig (Backup-Codes nicht erlaubt)' }, 401)
  return c.json({ ok: true, codes: r.codes })
})

export default router
