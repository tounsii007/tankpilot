import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * RFC 6238 TOTP implementation — pure Node, no external dep.
 *
 * - 30-second step, 6 digits, HMAC-SHA1 (Google Authenticator-compatible)
 * - verifyTotpCode accepts ±1 step skew (default), which covers clock drift
 *   and the few seconds while typing
 * - Secrets are base32-encoded (the format Authenticator apps expect)
 */

const STEP_SECONDS = 30
const CODE_DIGITS  = 6
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/* ─── Base32 encoding/decoding ────────────────────────────────────────────── */
export function base32Encode(buf: Buffer): string {
  let bits = 0
  let value = 0
  let out = ''
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i]
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += BASE32_ALPHABET[(value >>> bits) & 31]
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  }
  return out
}

export function base32Decode(str: string): Buffer {
  const cleaned = str.replace(/=+$/, '').toUpperCase().replace(/\s/g, '')
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const c of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(c)
    if (idx === -1) throw new Error(`Invalid base32 character: ${c}`)
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((value >>> bits) & 0xff)
    }
  }
  return Buffer.from(out)
}

/* ─── Secret generation ───────────────────────────────────────────────────── */
/** Generates a 20-byte (160-bit) secret encoded as a 32-character base32 string. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20))
}

/* ─── otpauth:// URL for QR code ──────────────────────────────────────────── */
export function buildOtpauthUrl(input: {
  secret: string
  accountName: string  // user email or username
  issuer:      string  // 'TankPilot'
}): string {
  const params = new URLSearchParams()
  params.set('secret', input.secret)
  params.set('issuer', input.issuer)
  params.set('algorithm', 'SHA1')
  params.set('digits', String(CODE_DIGITS))
  params.set('period', String(STEP_SECONDS))
  const label = `${encodeURIComponent(input.issuer)}:${encodeURIComponent(input.accountName)}`
  return `otpauth://totp/${label}?${params.toString()}`
}

/* ─── TOTP code generation + verification ─────────────────────────────────── */
export function generateTotpCode(secret: string, timestampMs: number = Date.now()): string {
  const counter = Math.floor(timestampMs / 1000 / STEP_SECONDS)
  return hotp(secret, counter)
}

function hotp(secret: string, counter: number): string {
  const key = base32Decode(secret)
  const counterBuf = Buffer.alloc(8)
  // Write counter as 64-bit big-endian
  counterBuf.writeBigUInt64BE(BigInt(counter))
  const hmac = createHmac('sha1', key).update(counterBuf).digest()
  // Dynamic truncation per RFC 4226
  const offset = hmac[hmac.length - 1] & 0x0f
  const binary =
    ((hmac[offset]     & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) <<  8) |
     (hmac[offset + 3] & 0xff)
  const code = binary % 10 ** CODE_DIGITS
  return code.toString().padStart(CODE_DIGITS, '0')
}

export interface VerifyOptions {
  /** Number of ±steps to accept (defaults to 1 = ±30 seconds). */
  window?: number
  /** Time of the verification (defaults to now). */
  now?: number
}

/** Constant-time TOTP verification with skew window. */
export function verifyTotpCode(secret: string, code: string, opts: VerifyOptions = {}): boolean {
  const cleaned = code.replace(/\s/g, '')
  if (!/^\d{6}$/.test(cleaned)) return false
  const now = opts.now ?? Date.now()
  const window = opts.window ?? 1
  const baseCounter = Math.floor(now / 1000 / STEP_SECONDS)
  const expectedBuf = Buffer.from(cleaned, 'utf-8')
  for (let i = -window; i <= window; i++) {
    const actual = Buffer.from(hotp(secret, baseCounter + i), 'utf-8')
    if (actual.length === expectedBuf.length && timingSafeEqual(actual, expectedBuf)) return true
  }
  return false
}

/* ─── Backup codes ────────────────────────────────────────────────────────── */
/**
 * Generates one-time backup codes (eight 10-character base32 codes).
 * Stored hashed in the DB; checked once and then marked used.
 */
export function generateBackupCodes(count = 8): string[] {
  const codes: string[] = []
  for (let i = 0; i < count; i++) {
    const raw = base32Encode(randomBytes(7)).slice(0, 10).toLowerCase()
    // Insert a hyphen for readability: XXXXX-XXXXX
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`)
  }
  return codes
}

/** Hashes a backup code (lowercased, no hyphens) using SHA-256. */
export function hashBackupCode(code: string): string {
  const normalized = code.replace(/[\s-]/g, '').toLowerCase()
  return createHmac('sha256', 'tp-backup-pepper').update(normalized).digest('hex')
}

/** Constant-time check against a list of hashed codes. Returns the index of the match, or -1. */
export function findBackupCodeMatch(input: string, hashedCodes: string[]): number {
  const inputHash = hashBackupCode(input)
  for (let i = 0; i < hashedCodes.length; i++) {
    if (hashedCodes[i].length !== inputHash.length) continue
    if (timingSafeEqual(Buffer.from(inputHash), Buffer.from(hashedCodes[i]))) return i
  }
  return -1
}
