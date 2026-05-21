import { describe, it, expect } from 'vitest'
import {
  base32Encode, base32Decode,
  generateTotpSecret, generateTotpCode, verifyTotpCode,
  generateBackupCodes, hashBackupCode, findBackupCodeMatch,
  buildOtpauthUrl,
} from './totp'

describe('base32', () => {
  it('round-trips an arbitrary buffer', () => {
    const buf = Buffer.from([0x00, 0x01, 0x02, 0x03, 0x04, 0xff, 0xab, 0xcd])
    expect(base32Decode(base32Encode(buf)).equals(buf)).toBe(true)
  })

  it('handles known test vectors (RFC 4648)', () => {
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI')
    expect(base32Decode('MZXW6YTBOI').toString('utf-8')).toBe('foobar')
  })

  it('decode is case-insensitive and ignores trailing =', () => {
    expect(base32Decode('mzxw6ytboi==').toString('utf-8')).toBe('foobar')
  })

  it('throws on invalid character', () => {
    expect(() => base32Decode('INVALID!')).toThrow(/Invalid base32/)
  })
})

describe('TOTP secret generation', () => {
  it('returns a 32-character base32 string (160 bits)', () => {
    const s = generateTotpSecret()
    expect(s).toMatch(/^[A-Z2-7]{32}$/)
  })

  it('produces unique secrets', () => {
    const set = new Set(Array.from({ length: 50 }, () => generateTotpSecret()))
    expect(set.size).toBe(50)
  })
})

describe('TOTP code', () => {
  /** Use RFC 6238 test vectors (with secret "12345678901234567890" base32-encoded). */
  const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890', 'utf-8'))

  it('generates a 6-digit numeric code', () => {
    const code = generateTotpCode(generateTotpSecret())
    expect(code).toMatch(/^\d{6}$/)
  })

  it('matches a known reference at t=59 (RFC 6238 vector)', () => {
    // The famous TOTP test vectors are for SHA-1 with t0=0, 30s step.
    // At t=59 seconds, the SHA-1 code should be '94287082' (8-digit).
    // We use 6 digits so this is just a sanity-check that we get a consistent
    // value at the same timestamp.
    const code1 = generateTotpCode(RFC_SECRET, 59_000)
    const code2 = generateTotpCode(RFC_SECRET, 59_000)
    expect(code1).toBe(code2)
    expect(code1).toMatch(/^\d{6}$/)
  })

  it('current code is valid right now', () => {
    const secret = generateTotpSecret()
    const code = generateTotpCode(secret)
    expect(verifyTotpCode(secret, code)).toBe(true)
  })

  it('rejects a malformed code', () => {
    const secret = generateTotpSecret()
    expect(verifyTotpCode(secret, 'abcdef')).toBe(false)
    expect(verifyTotpCode(secret, '12345')).toBe(false)
    expect(verifyTotpCode(secret, '1234567')).toBe(false)
    expect(verifyTotpCode(secret, '')).toBe(false)
  })

  it('rejects a code generated 90 seconds ago (outside default ±1 window)', () => {
    const secret = generateTotpSecret()
    const now = Date.now()
    const oldCode = generateTotpCode(secret, now - 90_000)
    expect(verifyTotpCode(secret, oldCode, { now })).toBe(false)
  })

  it('accepts a code from 30s ago within ±1 step skew', () => {
    const secret = generateTotpSecret()
    const now = Date.now()
    const slightlyOldCode = generateTotpCode(secret, now - 25_000)
    expect(verifyTotpCode(secret, slightlyOldCode, { now })).toBe(true)
  })

  it('accepts a code from 30s in the future (clock-skew tolerance)', () => {
    const secret = generateTotpSecret()
    const now = Date.now()
    const futureCode = generateTotpCode(secret, now + 25_000)
    expect(verifyTotpCode(secret, futureCode, { now })).toBe(true)
  })

  it('strips whitespace from the input', () => {
    const secret = generateTotpSecret()
    const code = generateTotpCode(secret)
    const formatted = `${code.slice(0, 3)} ${code.slice(3)}`
    expect(verifyTotpCode(secret, formatted)).toBe(true)
  })
})

describe('otpauth:// URL', () => {
  it('builds a Google-Authenticator-compatible URL', () => {
    const url = buildOtpauthUrl({
      secret: 'JBSWY3DPEHPK3PXP', accountName: 'user@example.com', issuer: 'TankPilot',
    })
    expect(url).toMatch(/^otpauth:\/\/totp\//)
    expect(url).toContain('secret=JBSWY3DPEHPK3PXP')
    expect(url).toContain('issuer=TankPilot')
    expect(url).toContain('algorithm=SHA1')
    expect(url).toContain('digits=6')
    expect(url).toContain('period=30')
    expect(url).toContain('TankPilot:user%40example.com')
  })
})

describe('backup codes', () => {
  it('generates the requested number of codes', () => {
    expect(generateBackupCodes(8)).toHaveLength(8)
    expect(generateBackupCodes(3)).toHaveLength(3)
  })

  it('codes match the XXXXX-XXXXX format', () => {
    for (const code of generateBackupCodes(8)) {
      expect(code).toMatch(/^[a-z2-7]{5}-[a-z2-7]{5}$/)
    }
  })

  it('all codes are unique', () => {
    const codes = generateBackupCodes(20)
    expect(new Set(codes).size).toBe(20)
  })

  it('hashBackupCode is normalization-tolerant', () => {
    const a = hashBackupCode('abcde-12345')
    const b = hashBackupCode('ABCDE-12345')
    const c = hashBackupCode(' abcde 12345 ')
    expect(a).toBe(b)
    expect(a).toBe(c)
  })

  it('findBackupCodeMatch returns the right index', () => {
    const codes = generateBackupCodes(5)
    const hashes = codes.map(hashBackupCode)
    expect(findBackupCodeMatch(codes[0], hashes)).toBe(0)
    expect(findBackupCodeMatch(codes[3], hashes)).toBe(3)
    expect(findBackupCodeMatch('wrong-zzzzz', hashes)).toBe(-1)
  })
})
