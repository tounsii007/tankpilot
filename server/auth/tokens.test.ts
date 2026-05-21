import { describe, it, expect, beforeAll } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-tokens-'))
  process.env.DB_PATH = join(dir, 'tokens.db')
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAA'
  process.env.NODE_ENV = 'test'
})

async function setup() {
  const users = await import('./users')
  const tokens = await import('./tokens')
  return { users, tokens }
}

describe('Password reset flow', () => {
  it('issuePasswordReset for unknown email is a silent no-op', async () => {
    const { tokens } = await setup()
    const r = tokens.issuePasswordReset({
      email: 'nobody@example.com',
      resetUrlBase: 'http://localhost:5173/reset',
    })
    expect(r.ok).toBe(true)
    expect(r.tokenForDev).toBeUndefined()
  })

  it('issuePasswordReset for known email returns dev token in non-prod', async () => {
    const { users, tokens } = await setup()
    await users.registerUser({ email: `pr-${Date.now()}@example.com`, password: 'StrongPw1!' })
    const r = tokens.issuePasswordReset({
      email: `pr-${Date.now()}@example.com`,
      resetUrlBase: 'http://localhost:5173/reset',
    })
    expect(r.ok).toBe(true)
    // Note: timestamp slightly differs between issue and look-up — register the
    // user with a known email and re-issue
    const known = `pr-known-${Math.random().toString(36).slice(2, 8)}@example.com`
    await users.registerUser({ email: known, password: 'StrongPw1!' })
    const r2 = tokens.issuePasswordReset({ email: known, resetUrlBase: 'http://localhost:5173/reset' })
    expect(r2.tokenForDev).toBeTruthy()
  })

  it('consumePasswordReset succeeds with a valid token + strong password', async () => {
    const { users, tokens } = await setup()
    const email = `pr-consume-${Math.random().toString(36).slice(2, 8)}@example.com`
    await users.registerUser({ email, password: 'OldPassword1!' })
    const issued = tokens.issuePasswordReset({ email, resetUrlBase: 'http://localhost:5173/reset' })
    const result = await tokens.consumePasswordReset({
      token: issued.tokenForDev!,
      newPassword: 'NewSecurePw1!',
    })
    expect(result.ok).toBe(true)

    // Verify login works with new password
    const login = await users.loginWithPassword(email, 'NewSecurePw1!')
    expect(login.ok).toBe(true)
    // Old password no longer works
    const oldLogin = await users.loginWithPassword(email, 'OldPassword1!')
    expect(oldLogin.ok).toBe(false)
  })

  it('rejects weak new password', async () => {
    const { users, tokens } = await setup()
    const email = `pr-weak-${Math.random().toString(36).slice(2, 8)}@example.com`
    await users.registerUser({ email, password: 'StrongPw1!' })
    const issued = tokens.issuePasswordReset({ email, resetUrlBase: 'http://localhost:5173/reset' })
    const r = await tokens.consumePasswordReset({ token: issued.tokenForDev!, newPassword: 'weak' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('weak_password')
  })

  it('rejects already-used token', async () => {
    const { users, tokens } = await setup()
    const email = `pr-used-${Math.random().toString(36).slice(2, 8)}@example.com`
    await users.registerUser({ email, password: 'StrongPw1!' })
    const issued = tokens.issuePasswordReset({ email, resetUrlBase: 'http://localhost:5173/reset' })
    const first = await tokens.consumePasswordReset({ token: issued.tokenForDev!, newPassword: 'NewPw1!Strong' })
    expect(first.ok).toBe(true)
    const second = await tokens.consumePasswordReset({ token: issued.tokenForDev!, newPassword: 'NewerPw2!Strong' })
    expect(second.ok).toBe(false)
    if (!second.ok) expect(second.reason).toBe('used')
  })

  it('rejects invalid token', async () => {
    const { tokens } = await setup()
    const r = await tokens.consumePasswordReset({
      token: 'totally-bogus-token-xyz',
      newPassword: 'StrongPw1!Reset',
    })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('invalid')
  })
})

describe('Email verification flow', () => {
  it('issueEmailVerification returns a dev token for unverified user', async () => {
    const { users, tokens } = await setup()
    const email = `ev-${Math.random().toString(36).slice(2, 8)}@example.com`
    const reg = await users.registerUser({ email, password: 'StrongPw1!' })
    expect(reg.user!.emailVerified).toBe(false)
    const r = tokens.issueEmailVerification({ userId: reg.user!.id, verifyUrlBase: 'http://localhost:5173/verify' })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.tokenForDev).toBeTruthy()
  })

  it('consumeEmailVerification flips email_verified=true', async () => {
    const { users, tokens } = await setup()
    const email = `ev-consume-${Math.random().toString(36).slice(2, 8)}@example.com`
    const reg = await users.registerUser({ email, password: 'StrongPw1!' })
    const issued = tokens.issueEmailVerification({ userId: reg.user!.id, verifyUrlBase: 'http://localhost:5173/v' })
    if (!issued.ok || !issued.tokenForDev) throw new Error('issue failed')

    const consumed = tokens.consumeEmailVerification(issued.tokenForDev)
    expect(consumed.ok).toBe(true)

    const fresh = users.findUserById(reg.user!.id)!
    expect(fresh.email_verified).toBe(1)
  })

  it('refuses to issue if already verified', async () => {
    const { users, tokens } = await setup()
    const email = `ev-already-${Math.random().toString(36).slice(2, 8)}@example.com`
    const reg = await users.registerUser({ email, password: 'StrongPw1!' })
    const issued = tokens.issueEmailVerification({ userId: reg.user!.id, verifyUrlBase: 'http://localhost:5173/v' })
    if (!issued.ok || !issued.tokenForDev) throw new Error('issue failed')
    tokens.consumeEmailVerification(issued.tokenForDev)
    const second = tokens.issueEmailVerification({ userId: reg.user!.id, verifyUrlBase: 'http://localhost:5173/v' })
    expect(second.ok).toBe(false)
    if (!second.ok) expect(second.reason).toBe('already_verified')
  })

  it('rejects used token on re-use', async () => {
    const { users, tokens } = await setup()
    const email = `ev-used-${Math.random().toString(36).slice(2, 8)}@example.com`
    const reg = await users.registerUser({ email, password: 'StrongPw1!' })
    const issued = tokens.issueEmailVerification({ userId: reg.user!.id, verifyUrlBase: 'http://localhost:5173/v' })
    if (!issued.ok || !issued.tokenForDev) throw new Error('issue failed')
    tokens.consumeEmailVerification(issued.tokenForDev)
    const second = tokens.consumeEmailVerification(issued.tokenForDev)
    expect(second.ok).toBe(false)
    if (!second.ok) expect(second.reason).toBe('used')
  })

  it('rejects invalid token', async () => {
    const { tokens } = await setup()
    const r = tokens.consumeEmailVerification('not-a-real-token-zzz')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('invalid')
  })
})
