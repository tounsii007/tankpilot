import { describe, it, expect, beforeAll } from 'vitest'

beforeAll(() => {
  // Force mock mode (no real Google creds) and a unique DB
  process.env.GOOGLE_CLIENT_ID = ''
  process.env.GOOGLE_CLIENT_SECRET = ''
  process.env.DB_PATH = './server/test-google.db'
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAAA'
})

const importGoogle = async () => import('./google')

describe('PKCE helpers', () => {
  it('codeChallengeS256 is base64url-encoded SHA-256', async () => {
    const { codeChallengeS256 } = await importGoogle()
    const ch = codeChallengeS256('verifier-abc-123')
    expect(ch).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(ch.length).toBeGreaterThan(40)
  })

  it('different verifiers produce different challenges', async () => {
    const { codeChallengeS256 } = await importGoogle()
    expect(codeChallengeS256('a')).not.toBe(codeChallengeS256('b'))
  })

  it('generateCodeVerifier produces URL-safe high-entropy strings', async () => {
    const { generateCodeVerifier } = await importGoogle()
    const v1 = generateCodeVerifier()
    const v2 = generateCodeVerifier()
    expect(v1).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(v1).not.toBe(v2)
    expect(v1.length).toBeGreaterThanOrEqual(60)
  })
})

describe('Authorize URL', () => {
  it('in mock mode points at /api/auth/google/mock', async () => {
    const { buildGoogleAuthorizeUrl, GOOGLE_MOCK_MODE } = await importGoogle()
    expect(GOOGLE_MOCK_MODE).toBe(true)
    const url = buildGoogleAuthorizeUrl({ state: 's1', codeChallenge: 'c1' })
    expect(url).toContain('/api/auth/google/mock')
    expect(url).toContain('state=s1')
  })
})

describe('OAuth state storage', () => {
  it('stores and consumes once', async () => {
    const { storeOAuthState, consumeOAuthState } = await importGoogle()
    storeOAuthState({ state: 'state-1', codeVerifier: 'verifier-1', redirectTo: '/dashboard' })
    const first  = consumeOAuthState('state-1')
    const second = consumeOAuthState('state-1')
    expect(first).toEqual({ codeVerifier: 'verifier-1', redirectTo: '/dashboard' })
    expect(second).toBeNull()
  })

  it('returns null for unknown state', async () => {
    const { consumeOAuthState } = await importGoogle()
    expect(consumeOAuthState('never-stored')).toBeNull()
  })
})

describe('Mock token exchange', () => {
  it('decodes a base64url-encoded JSON profile', async () => {
    const { exchangeCodeForProfile } = await importGoogle()
    const profile = { sub: 'mock-1', email: 'a@b.de', email_verified: true, name: 'A B' }
    const code = Buffer.from(JSON.stringify(profile)).toString('base64url')
    const result = await exchangeCodeForProfile({ code, codeVerifier: 'whatever' })
    expect(result.sub).toBe('mock-1')
    expect(result.email).toBe('a@b.de')
  })

  it('throws on invalid mock code', async () => {
    const { exchangeCodeForProfile } = await importGoogle()
    await expect(exchangeCodeForProfile({ code: 'not-base64-json', codeVerifier: '' })).rejects.toThrow()
  })
})
