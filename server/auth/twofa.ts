import { db } from '../db'
import { findUserById } from './users'
import {
  generateTotpSecret, verifyTotpCode, generateBackupCodes,
  hashBackupCode, findBackupCodeMatch, buildOtpauthUrl,
} from './totp'
import QRCode from 'qrcode'

/* ─── DB schema (additive) ───────────────────────────────────────────────── */
const hasColumn = (table: string, col: string): boolean => {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  return rows.some(r => r.name === col)
}

if (!hasColumn('users', '2fa_enabled'))       db.exec(`ALTER TABLE users ADD COLUMN "2fa_enabled" INTEGER NOT NULL DEFAULT 0`)
if (!hasColumn('users', '2fa_secret'))        db.exec(`ALTER TABLE users ADD COLUMN "2fa_secret" TEXT`)
if (!hasColumn('users', '2fa_backup_codes'))  db.exec(`ALTER TABLE users ADD COLUMN "2fa_backup_codes" TEXT`)  // JSON array of hashes

db.exec(`
  -- Pending 2FA enrollments (temporary secrets before user confirms)
  CREATE TABLE IF NOT EXISTS twofa_enrollments (
    user_id     TEXT PRIMARY KEY,
    secret      TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    expires_at  INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  -- Temporary MFA challenge tokens issued after password OK but before code verified
  CREATE TABLE IF NOT EXISTS mfa_challenges (
    token       TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    expires_at  INTEGER NOT NULL,
    consumed_at INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`)

// GC stale challenges + enrollments every 5 min
setInterval(() => {
  const now = Date.now()
  db.prepare(`DELETE FROM twofa_enrollments WHERE expires_at <= ?`).run(now)
  db.prepare(`DELETE FROM mfa_challenges WHERE expires_at <= ?`).run(now)
}, 5 * 60 * 1000).unref()

const ENROLLMENT_TTL_MS = 10 * 60 * 1000       // 10 min to confirm
const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000     // 5 min between password & TOTP step

/* ─── Status ──────────────────────────────────────────────────────────────── */
export function isTwoFactorEnabled(userId: string): boolean {
  const row = db.prepare(`SELECT "2fa_enabled" AS enabled FROM users WHERE id = ?`).get(userId) as { enabled: number } | undefined
  return row?.enabled === 1
}

/* ─── Enrollment (Step 1) ─────────────────────────────────────────────────── */
export interface EnrollmentResult {
  secret: string
  otpauthUrl: string
  qrDataUrl: string  // PNG data URL for instant <img src=...> rendering
}

export async function startTwoFactorEnrollment(userId: string): Promise<EnrollmentResult> {
  const user = findUserById(userId)
  if (!user) throw new Error('User not found')
  if (user['2fa_enabled' as keyof typeof user] === 1) {
    throw new Error('2FA already enabled')
  }

  const secret = generateTotpSecret()
  const now = Date.now()
  db.prepare(`
    INSERT INTO twofa_enrollments (user_id, secret, created_at, expires_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET secret = excluded.secret,
      created_at = excluded.created_at, expires_at = excluded.expires_at
  `).run(userId, secret, now, now + ENROLLMENT_TTL_MS)

  const otpauthUrl = buildOtpauthUrl({
    secret,
    accountName: user.email,
    issuer: 'TankPilot',
  })

  const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 256,
    color: { dark: '#000000', light: '#FFFFFF' },
  })

  return { secret, otpauthUrl, qrDataUrl }
}

/* ─── Confirm enrollment (Step 2) ─────────────────────────────────────────── */
export interface EnableResult {
  ok: boolean
  backupCodes?: string[]
  reason?: 'no_enrollment' | 'expired' | 'invalid_code' | 'already_enabled'
}

export function confirmAndEnableTwoFactor(userId: string, code: string): EnableResult {
  const user = findUserById(userId)
  if (!user) return { ok: false, reason: 'no_enrollment' }
  if ((user['2fa_enabled' as keyof typeof user] as number) === 1) {
    return { ok: false, reason: 'already_enabled' }
  }

  const enrollment = db.prepare(`SELECT * FROM twofa_enrollments WHERE user_id = ?`).get(userId) as
    | { user_id: string; secret: string; expires_at: number }
    | undefined
  if (!enrollment) return { ok: false, reason: 'no_enrollment' }
  if (enrollment.expires_at <= Date.now()) {
    db.prepare(`DELETE FROM twofa_enrollments WHERE user_id = ?`).run(userId)
    return { ok: false, reason: 'expired' }
  }

  if (!verifyTotpCode(enrollment.secret, code)) {
    return { ok: false, reason: 'invalid_code' }
  }

  // Success — generate backup codes, persist
  const plainBackupCodes = generateBackupCodes(8)
  const hashes = plainBackupCodes.map(hashBackupCode)

  db.prepare(`
    UPDATE users
    SET "2fa_enabled" = 1, "2fa_secret" = ?, "2fa_backup_codes" = ?, updated_at = ?
    WHERE id = ?
  `).run(enrollment.secret, JSON.stringify(hashes), Date.now(), userId)
  db.prepare(`DELETE FROM twofa_enrollments WHERE user_id = ?`).run(userId)

  return { ok: true, backupCodes: plainBackupCodes }
}

/* ─── Disable ─────────────────────────────────────────────────────────────── */
export function disableTwoFactor(userId: string, code: string): { ok: boolean; reason?: string } {
  const row = db.prepare(`SELECT "2fa_secret" AS secret, "2fa_backup_codes" AS codes, "2fa_enabled" AS enabled FROM users WHERE id = ?`)
    .get(userId) as { secret: string | null; codes: string | null; enabled: number } | undefined
  if (!row || row.enabled !== 1) return { ok: false, reason: 'not_enabled' }
  if (!row.secret) return { ok: false, reason: 'state_corrupt' }

  // Accept TOTP code OR a backup code
  if (!verifyTotpCode(row.secret, code)) {
    const hashed = row.codes ? (JSON.parse(row.codes) as string[]) : []
    if (findBackupCodeMatch(code, hashed) === -1) {
      return { ok: false, reason: 'invalid_code' }
    }
  }

  db.prepare(`
    UPDATE users SET "2fa_enabled" = 0, "2fa_secret" = NULL, "2fa_backup_codes" = NULL, updated_at = ?
    WHERE id = ?
  `).run(Date.now(), userId)
  return { ok: true }
}

/* ─── Verify during login ─────────────────────────────────────────────────── */
export interface VerifyResult {
  ok: boolean
  usedBackupCode?: boolean
  reason?: 'invalid_code'
}

export function verifyTwoFactor(userId: string, code: string): VerifyResult {
  const row = db.prepare(`SELECT "2fa_secret" AS secret, "2fa_backup_codes" AS codes FROM users WHERE id = ?`)
    .get(userId) as { secret: string | null; codes: string | null } | undefined
  if (!row || !row.secret) return { ok: false, reason: 'invalid_code' }

  if (verifyTotpCode(row.secret, code)) return { ok: true }

  // Try backup codes (one-time)
  const hashed = row.codes ? (JSON.parse(row.codes) as string[]) : []
  const idx = findBackupCodeMatch(code, hashed)
  if (idx >= 0) {
    // Mark used by removing it from the list
    const remaining = hashed.filter((_, i) => i !== idx)
    db.prepare(`UPDATE users SET "2fa_backup_codes" = ?, updated_at = ? WHERE id = ?`)
      .run(JSON.stringify(remaining), Date.now(), userId)
    return { ok: true, usedBackupCode: true }
  }

  return { ok: false, reason: 'invalid_code' }
}

/** Regenerate backup codes (auth-required action). Returns new plaintext codes. */
export function regenerateBackupCodes(userId: string, currentCode: string): { ok: boolean; codes?: string[] } {
  const v = verifyTwoFactor(userId, currentCode)
  if (!v.ok || v.usedBackupCode) return { ok: false }  // require fresh TOTP, not backup
  const codes = generateBackupCodes(8)
  const hashes = codes.map(hashBackupCode)
  db.prepare(`UPDATE users SET "2fa_backup_codes" = ?, updated_at = ? WHERE id = ?`)
    .run(JSON.stringify(hashes), Date.now(), userId)
  return { ok: true, codes }
}

/* ─── MFA challenge tokens (between password and code) ────────────────────── */
import { randomToken, hashToken } from './hash'

export function createMfaChallenge(userId: string): string {
  const raw = randomToken(32)
  const now = Date.now()
  db.prepare(`
    INSERT INTO mfa_challenges (token, user_id, created_at, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(hashToken(raw), userId, now, now + MFA_CHALLENGE_TTL_MS)
  return raw
}

export function consumeMfaChallenge(rawToken: string): { userId: string } | null {
  const row = db.prepare(`SELECT * FROM mfa_challenges WHERE token = ?`).get(hashToken(rawToken)) as
    | { token: string; user_id: string; expires_at: number; consumed_at: number | null }
    | undefined
  if (!row) return null
  if (row.consumed_at) return null
  if (row.expires_at <= Date.now()) return null
  db.prepare(`UPDATE mfa_challenges SET consumed_at = ? WHERE token = ?`).run(Date.now(), row.token)
  return { userId: row.user_id }
}
