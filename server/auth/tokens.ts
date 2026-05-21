import { db } from '../db'
import { hashToken, randomToken, hashPassword, passwordMeetsPolicy } from './hash'
import { findUserByEmail, findUserById, normalizeEmail, rowToDto } from './users'
import { queueEmail, passwordResetEmail, emailVerificationEmail } from './mailer'

const PASSWORD_RESET_TTL_MIN = 30
const EMAIL_VERIFY_TTL_H = 24

/* ─── Password reset ─────────────────────────────────────────────────────── */

export interface IssuePasswordResetInput {
  email: string
  resetUrlBase: string  // e.g. 'http://localhost:5173/reset-password'
}

/**
 * Always returns { ok: true } even if the email is not registered — this
 * avoids leaking which addresses exist. Only sends an email when the user
 * actually exists.
 */
export function issuePasswordReset(input: IssuePasswordResetInput): { ok: true; tokenForDev?: string } {
  const row = findUserByEmail(input.email)
  if (!row) return { ok: true }
  // Skip OAuth-only accounts — they don't have a password to reset
  if (!row.password_hash) return { ok: true }

  const token = randomToken(32)
  const now = Date.now()
  const expiresAt = now + PASSWORD_RESET_TTL_MIN * 60 * 1000

  db.prepare(`
    INSERT INTO password_resets (token_hash, user_id, created_at, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(hashToken(token), row.id, now, expiresAt)

  const url = `${input.resetUrlBase}?token=${encodeURIComponent(token)}`
  queueEmail(passwordResetEmail({
    email: row.email, resetUrl: url, expiresInMinutes: PASSWORD_RESET_TTL_MIN,
  }))

  return process.env.NODE_ENV !== 'production'
    ? { ok: true, tokenForDev: token }
    : { ok: true }
}

export interface ConsumePasswordResetInput {
  token: string
  newPassword: string
}

export type ConsumePasswordResetResult =
  | { ok: true; userId: string; email: string }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' | 'weak_password'; passwordReasons?: string[] }

export async function consumePasswordReset(input: ConsumePasswordResetInput): Promise<ConsumePasswordResetResult> {
  const policy = passwordMeetsPolicy(input.newPassword)
  if (!policy.ok) return { ok: false, reason: 'weak_password', passwordReasons: policy.reasons }

  const row = db.prepare(`SELECT * FROM password_resets WHERE token_hash = ?`).get(hashToken(input.token)) as
    | { token_hash: string; user_id: string; created_at: number; expires_at: number; used_at: number | null }
    | undefined

  if (!row) return { ok: false, reason: 'invalid' }
  if (row.used_at) return { ok: false, reason: 'used' }
  if (row.expires_at <= Date.now()) return { ok: false, reason: 'expired' }

  const user = findUserById(row.user_id)
  if (!user) return { ok: false, reason: 'invalid' }

  const newHash = await hashPassword(input.newPassword)
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`)
    .run(newHash, Date.now(), user.id)
  db.prepare(`UPDATE password_resets SET used_at = ? WHERE token_hash = ?`)
    .run(Date.now(), row.token_hash)

  // Revoke all existing sessions on password change (forces re-login everywhere)
  db.prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`)
    .run(Date.now(), user.id)

  return { ok: true, userId: user.id, email: user.email }
}

/* ─── Email verification ─────────────────────────────────────────────────── */

export interface IssueEmailVerificationInput {
  userId: string
  verifyUrlBase: string  // e.g. 'http://localhost:5173/verify-email'
}

export function issueEmailVerification(input: IssueEmailVerificationInput): { ok: true; tokenForDev?: string } | { ok: false; reason: 'already_verified' | 'user_not_found' } {
  const user = findUserById(input.userId)
  if (!user) return { ok: false, reason: 'user_not_found' }
  if (user.email_verified) return { ok: false, reason: 'already_verified' }

  const token = randomToken(32)
  const now = Date.now()
  const expiresAt = now + EMAIL_VERIFY_TTL_H * 3600 * 1000

  db.prepare(`
    INSERT INTO email_verifications (token_hash, user_id, email, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(hashToken(token), user.id, user.email, now, expiresAt)

  const url = `${input.verifyUrlBase}?token=${encodeURIComponent(token)}`
  queueEmail(emailVerificationEmail({
    email: user.email, verifyUrl: url, expiresInHours: EMAIL_VERIFY_TTL_H,
  }))

  return process.env.NODE_ENV !== 'production'
    ? { ok: true, tokenForDev: token }
    : { ok: true }
}

export type ConsumeEmailVerificationResult =
  | { ok: true; userId: string; email: string }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' }

export function consumeEmailVerification(token: string): ConsumeEmailVerificationResult {
  const row = db.prepare(`SELECT * FROM email_verifications WHERE token_hash = ?`).get(hashToken(token)) as
    | { token_hash: string; user_id: string; email: string; expires_at: number; used_at: number | null }
    | undefined

  if (!row) return { ok: false, reason: 'invalid' }
  if (row.used_at) return { ok: false, reason: 'used' }
  if (row.expires_at <= Date.now()) return { ok: false, reason: 'expired' }

  const user = findUserById(row.user_id)
  if (!user) return { ok: false, reason: 'invalid' }

  // Only mark verified if the email at issue-time matches the user's current
  // email (handles email-change before verification)
  if (normalizeEmail(user.email) === normalizeEmail(row.email)) {
    db.prepare(`UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?`)
      .run(Date.now(), user.id)
  }
  db.prepare(`UPDATE email_verifications SET used_at = ? WHERE token_hash = ?`)
    .run(Date.now(), row.token_hash)

  return { ok: true, userId: user.id, email: user.email }
}

// Re-export for convenience
export { rowToDto }
