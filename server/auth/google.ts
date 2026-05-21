import { createHash } from 'node:crypto'
import { db } from '../db'
import { randomToken } from './hash'

/**
 * Google OAuth 2.0 Authorization Code flow with PKCE.
 *
 * In dev mode (no GOOGLE_CLIENT_ID env) we use a MOCK provider that
 * round-trips a fake profile so the full UI flow stays testable.
 * In production set GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET + GOOGLE_REDIRECT_URI.
 */

export const GOOGLE_CLIENT_ID     = process.env.GOOGLE_CLIENT_ID     ?? ''
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? ''
export const GOOGLE_REDIRECT_URI  = process.env.GOOGLE_REDIRECT_URI
                                  ?? `http://localhost:5173/api/auth/google/callback`

export const GOOGLE_MOCK_MODE = !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET

/* ─── PKCE helpers ───────────────────────────────────────────────────────── */
export function generateCodeVerifier(): string {
  return randomToken(48)
}

export function codeChallengeS256(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url')
}

/* ─── State storage (DB-backed, time-limited) ────────────────────────────── */
const STATE_TTL_MS = 10 * 60 * 1000  // 10 min

export function storeOAuthState(input: { state: string; codeVerifier: string; redirectTo?: string | null }) {
  const now = Date.now()
  db.prepare(`
    INSERT INTO oauth_states (state, code_verifier, redirect_to, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(input.state, input.codeVerifier, input.redirectTo ?? null, now, now + STATE_TTL_MS)
}

export function consumeOAuthState(state: string): { codeVerifier: string; redirectTo: string | null } | null {
  const now = Date.now()
  const row = db.prepare(`SELECT * FROM oauth_states WHERE state = ? AND expires_at > ?`).get(state, now)
  if (!row) return null
  const r = row as { state: string; code_verifier: string; redirect_to: string | null }
  // One-time use — delete after consuming
  db.prepare(`DELETE FROM oauth_states WHERE state = ?`).run(state)
  return { codeVerifier: r.code_verifier, redirectTo: r.redirect_to }
}

/** GC stale states every 5 min. */
setInterval(() => {
  db.prepare(`DELETE FROM oauth_states WHERE expires_at <= ?`).run(Date.now())
}, 5 * 60 * 1000).unref()

/* ─── Build authorization URL ────────────────────────────────────────────── */
export function buildGoogleAuthorizeUrl(input: { state: string; codeChallenge: string }): string {
  if (GOOGLE_MOCK_MODE) {
    // Mock auth page hosted by us — see /api/auth/google/mock route
    const u = new URL(`http://localhost:${process.env.PORT ?? 3001}/api/auth/google/mock`)
    u.searchParams.set('state', input.state)
    return u.toString()
  }
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  u.searchParams.set('client_id',             GOOGLE_CLIENT_ID)
  u.searchParams.set('redirect_uri',          GOOGLE_REDIRECT_URI)
  u.searchParams.set('response_type',         'code')
  u.searchParams.set('scope',                 'openid email profile')
  u.searchParams.set('state',                 input.state)
  u.searchParams.set('code_challenge',        input.codeChallenge)
  u.searchParams.set('code_challenge_method', 'S256')
  u.searchParams.set('access_type',           'online')
  u.searchParams.set('prompt',                'select_account')
  return u.toString()
}

/* ─── Token exchange + profile lookup ────────────────────────────────────── */
export interface GoogleProfile {
  sub: string        // Google user id (stable)
  email: string
  email_verified: boolean
  name?: string
  picture?: string
}

export async function exchangeCodeForProfile(input: {
  code:         string
  codeVerifier: string
}): Promise<GoogleProfile> {
  if (GOOGLE_MOCK_MODE) {
    // Decode mock code = base64url(JSON profile)
    try {
      const json = Buffer.from(input.code, 'base64url').toString('utf-8')
      const p = JSON.parse(json) as GoogleProfile
      if (!p.sub || !p.email) throw new Error('Mock profile malformed')
      return p
    } catch {
      throw new Error('Invalid mock code')
    }
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type:    'authorization_code',
      code:          input.code,
      code_verifier: input.codeVerifier,
      client_id:     GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri:  GOOGLE_REDIRECT_URI,
    }),
  })
  if (!tokenRes.ok) {
    throw new Error(`Google token exchange failed: ${tokenRes.status}`)
  }
  const tokens = await tokenRes.json() as { access_token?: string; id_token?: string }
  if (!tokens.access_token) throw new Error('Google: no access_token')

  // Use the userinfo endpoint (id_token decode is also acceptable; this is simpler)
  const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  })
  if (!userRes.ok) throw new Error('Google userinfo failed')
  const profile = await userRes.json() as GoogleProfile
  if (!profile.sub || !profile.email) throw new Error('Google: malformed profile')
  return profile
}
