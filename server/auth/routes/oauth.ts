/*
 * Third-party OAuth endpoints — currently Google only.
 * Owns the authorize → callback flow, the dev-only mock account picker,
 * and the /providers discovery endpoint.
 */

import { Hono } from 'hono'
import {
  createSession, logLoginEvent, upsertOAuthUser,
} from '../users'
import { signAccessToken, REFRESH_TOKEN_TTL_S } from '../jwt'
import { setAuthCookies } from '../cookies'
import {
  GOOGLE_MOCK_MODE, generateCodeVerifier, codeChallengeS256,
  storeOAuthState, consumeOAuthState, buildGoogleAuthorizeUrl,
  exchangeCodeForProfile, type GoogleProfile,
} from '../google'
import { randomToken } from '../hash'

const router = new Hono()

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

export default router
