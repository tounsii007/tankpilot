import { describe, it, expect } from 'vitest'
import {
  hashPassword, verifyPassword, hashToken, randomToken,
  passwordStrength, passwordMeetsPolicy,
} from './hash'

describe('hashPassword + verifyPassword', () => {
  it('produces a bcrypt-format hash', async () => {
    const hash = await hashPassword('CorrectHorse4!')
    expect(hash).toMatch(/^\$2[aby]\$12\$/)
  })

  it('roundtrips: verifyPassword returns true for the right password', async () => {
    const hash = await hashPassword('MyS3cretPass!')
    expect(await verifyPassword('MyS3cretPass!', hash)).toBe(true)
  })

  it('rejects wrong password', async () => {
    const hash = await hashPassword('Test12345!')
    expect(await verifyPassword('Test12345X', hash)).toBe(false)
  })

  it('produces different hashes for the same password (random salt)', async () => {
    const h1 = await hashPassword('SamePassw0rd!')
    const h2 = await hashPassword('SamePassw0rd!')
    expect(h1).not.toBe(h2)
  })

  it('rejects too-short passwords', async () => {
    await expect(hashPassword('short')).rejects.toThrow(/at least 8/i)
  })

  it('rejects too-long passwords', async () => {
    await expect(hashPassword('a'.repeat(129))).rejects.toThrow(/at most 128/i)
  })

  it('verifyPassword returns false for empty/invalid hashes', async () => {
    expect(await verifyPassword('anything', '')).toBe(false)
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false)
  })
})

describe('hashToken (SHA-256)', () => {
  it('produces a 64-char hex digest', () => {
    expect(hashToken('abc')).toMatch(/^[a-f0-9]{64}$/)
  })

  it('is deterministic', () => {
    expect(hashToken('same')).toBe(hashToken('same'))
  })

  it('different inputs produce different digests', () => {
    expect(hashToken('a')).not.toBe(hashToken('b'))
  })
})

describe('randomToken', () => {
  it('returns a URL-safe base64 string', () => {
    const t = randomToken(32)
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('produces unique tokens', () => {
    const set = new Set(Array.from({ length: 50 }, () => randomToken(16)))
    expect(set.size).toBe(50)
  })

  it('size scales roughly with byte count', () => {
    expect(randomToken(16).length).toBeGreaterThanOrEqual(20)
    expect(randomToken(48).length).toBeGreaterThanOrEqual(60)
  })
})

describe('passwordStrength', () => {
  it('scores 0 for empty string', () => {
    expect(passwordStrength('').score).toBe(0)
  })

  it('scores 4 for a strong password', () => {
    expect(passwordStrength('Aa1!aaaa').score).toBe(4)
  })

  it('scores 1 for length-only', () => {
    expect(passwordStrength('aaaaaaaa').score).toBe(1)
  })

  it('returns improvement reasons for weak passwords', () => {
    const r = passwordStrength('abc')
    expect(r.reasons.length).toBeGreaterThan(0)
    expect(r.reasons.some(x => /8 Zeichen/i.test(x))).toBe(true)
  })
})

describe('passwordMeetsPolicy', () => {
  it('accepts strong passwords', () => {
    expect(passwordMeetsPolicy('Aa1!aaaa').ok).toBe(true)
  })

  it('rejects too-short passwords', () => {
    expect(passwordMeetsPolicy('Aa1!').ok).toBe(false)
  })

  it('rejects too-long passwords', () => {
    expect(passwordMeetsPolicy('A1!' + 'a'.repeat(200)).ok).toBe(false)
  })

  it('rejects passwords missing variety (score < 3)', () => {
    expect(passwordMeetsPolicy('aaaaaaaa').ok).toBe(false)  // score 1
    expect(passwordMeetsPolicy('Aaaaaaaa').ok).toBe(false)  // score 2
  })

  it('accepts score-3 passwords (length+upper+digit, no special)', () => {
    expect(passwordMeetsPolicy('Aaaaaa11').ok).toBe(true)
  })
})
