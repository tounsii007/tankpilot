import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'

/** Hash a password using bcrypt with cost factor 12 (OWASP recommendation). */
export async function hashPassword(plain: string): Promise<string> {
  if (plain.length < 8) {
    throw new Error('Password must be at least 8 characters')
  }
  if (plain.length > 128) {
    throw new Error('Password must be at most 128 characters')
  }
  return bcrypt.hash(plain, 12)
}

/** Constant-time compare. */
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  if (!hash) return false
  try {
    return await bcrypt.compare(plain, hash)
  } catch {
    return false
  }
}

/** Hash a refresh token before storing — we never store the raw token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Cryptographically secure random URL-safe token. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

/**
 * Password strength score 0-4 (matches OWASP guidance).
 * Used by frontend but also enforced server-side for new accounts.
 */
export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; reasons: string[] } {
  const reasons: string[] = []
  let score = 0
  if (pw.length >= 8) score++; else reasons.push('Mindestens 8 Zeichen')
  if (/[A-Z]/.test(pw)) score++; else reasons.push('Mindestens 1 Großbuchstabe')
  if (/[0-9]/.test(pw)) score++; else reasons.push('Mindestens 1 Ziffer')
  if (/[^A-Za-z0-9]/.test(pw)) score++; else reasons.push('Mindestens 1 Sonderzeichen')
  // Cap score at 4
  return { score: Math.min(score, 4) as 0|1|2|3|4, reasons }
}

/** Check if password meets minimum policy. */
export function passwordMeetsPolicy(pw: string): { ok: boolean; reasons: string[] } {
  if (pw.length < 8) return { ok: false, reasons: ['Mindestens 8 Zeichen'] }
  if (pw.length > 128) return { ok: false, reasons: ['Höchstens 128 Zeichen'] }
  const { score, reasons } = passwordStrength(pw)
  if (score < 3) return { ok: false, reasons }
  return { ok: true, reasons: [] }
}
