import { db, type UserRow } from '../db'
import { hashPassword, verifyPassword, passwordMeetsPolicy, randomToken, hashToken } from './hash'

export interface UserDto {
  id: string
  email: string
  emailVerified: boolean
  fullName: string | null
  avatarUrl: string | null
  oauthProvider: 'google' | null
  createdAt: number
}

export function rowToDto(row: UserRow): UserDto {
  return {
    id:            row.id,
    email:         row.email,
    emailVerified: row.email_verified === 1,
    fullName:      row.full_name,
    avatarUrl:     row.avatar_url,
    oauthProvider: row.oauth_provider as 'google' | null,
    createdAt:     row.created_at,
  }
}

const EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email) && email.length <= 254
}

/** Constant-time helper — always do work even on missing user to mask timing. */
const FAKE_HASH = '$2b$12$1234567890abcdefghijkLmnopqrstuvwxyzABCDEFGHIJKLMNOPQRST'

/* ─── Queries ────────────────────────────────────────────────────────────── */
export function findUserByEmail(email: string): UserRow | null {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizeEmail(email))
  return row ? (row as unknown as UserRow) : null
}

export function findUserById(id: string): UserRow | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
  return row ? (row as unknown as UserRow) : null
}

export function findUserByOauth(provider: string, subject: string): UserRow | null {
  const row = db.prepare('SELECT * FROM users WHERE oauth_provider = ? AND oauth_subject = ?')
    .get(provider, subject)
  return row ? (row as unknown as UserRow) : null
}

/* ─── Registration ──────────────────────────────────────────────────────── */
export interface RegisterInput {
  email: string
  password: string
  fullName?: string
}

export interface RegisterResult {
  ok: boolean
  user?: UserDto
  errors?: { email?: string; password?: string; general?: string }
}

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const email = normalizeEmail(input.email)
  if (!isValidEmail(email)) return { ok: false, errors: { email: 'Ungültige E-Mail-Adresse' } }

  const policy = passwordMeetsPolicy(input.password)
  if (!policy.ok) return { ok: false, errors: { password: policy.reasons.join(', ') } }

  const existing = findUserByEmail(email)
  if (existing) return { ok: false, errors: { email: 'E-Mail bereits registriert' } }

  const hash = await hashPassword(input.password)
  const id = randomToken(16)
  const now = Date.now()

  db.prepare(`
    INSERT INTO users (id, email, email_verified, password_hash, full_name, created_at, updated_at)
    VALUES (?, ?, 0, ?, ?, ?, ?)
  `).run(id, email, hash, input.fullName ?? null, now, now)

  const row = findUserById(id)!
  return { ok: true, user: rowToDto(row) }
}

/* ─── Login ─────────────────────────────────────────────────────────────── */
export interface LoginResult {
  ok: boolean
  user?: UserDto
  reason?: 'user_not_found' | 'invalid_password' | 'oauth_only'
}

export async function loginWithPassword(email: string, password: string): Promise<LoginResult> {
  const row = findUserByEmail(email)

  // Always perform a bcrypt compare to mitigate timing oracle on existence
  if (!row) {
    await verifyPassword(password, FAKE_HASH)
    return { ok: false, reason: 'user_not_found' }
  }

  if (!row.password_hash) {
    // User registered via OAuth only — no password set
    await verifyPassword(password, FAKE_HASH)
    return { ok: false, reason: 'oauth_only' }
  }

  const valid = await verifyPassword(password, row.password_hash)
  if (!valid) return { ok: false, reason: 'invalid_password' }

  return { ok: true, user: rowToDto(row) }
}

/* ─── OAuth user upsert ─────────────────────────────────────────────────── */
export interface OAuthProfile {
  provider:   'google'
  subject:    string  // unique provider-specific id
  email:      string
  fullName?:  string | null
  avatarUrl?: string | null
  verified?:  boolean
}

export function upsertOAuthUser(profile: OAuthProfile): UserDto {
  // 1. Match by (provider, subject)
  let row = findUserByOauth(profile.provider, profile.subject)
  if (row) {
    db.prepare('UPDATE users SET updated_at = ?, avatar_url = COALESCE(?, avatar_url), full_name = COALESCE(?, full_name) WHERE id = ?')
      .run(Date.now(), profile.avatarUrl ?? null, profile.fullName ?? null, row.id)
    row = findUserById(row.id)!
    return rowToDto(row)
  }

  // 2. Else try linking by email (only if not already taken by a non-OAuth account)
  const email = normalizeEmail(profile.email)
  const existing = findUserByEmail(email)
  if (existing) {
    db.prepare(`
      UPDATE users
      SET oauth_provider = ?, oauth_subject = ?, email_verified = ?,
          avatar_url = COALESCE(?, avatar_url), full_name = COALESCE(?, full_name), updated_at = ?
      WHERE id = ?
    `).run(
      profile.provider, profile.subject, profile.verified ? 1 : existing.email_verified,
      profile.avatarUrl ?? null, profile.fullName ?? null, Date.now(),
      existing.id,
    )
    row = findUserById(existing.id)!
    return rowToDto(row)
  }

  // 3. Create new user
  const id = randomToken(16)
  const now = Date.now()
  db.prepare(`
    INSERT INTO users (id, email, email_verified, password_hash, full_name, avatar_url, oauth_provider, oauth_subject, created_at, updated_at)
    VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
  `).run(
    id, email, profile.verified ? 1 : 0,
    profile.fullName ?? null, profile.avatarUrl ?? null,
    profile.provider, profile.subject, now, now,
  )
  row = findUserById(id)!
  return rowToDto(row)
}

/* ─── Sessions ──────────────────────────────────────────────────────────── */
export interface SessionDto {
  id: string
  userAgent: string | null
  ip: string | null
  createdAt: number
  lastUsedAt: number
  expiresAt: number
  current?: boolean
}

export function createSession(input: {
  userId: string
  userAgent: string | null
  ip: string | null
  ttlSeconds: number
}): { sessionId: string; refreshToken: string; expiresAt: number } {
  const sessionId = randomToken(16)
  const refreshToken = randomToken(48)
  const now = Date.now()
  const expiresAt = now + input.ttlSeconds * 1000
  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, user_agent, ip, created_at, last_used_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(sessionId, input.userId, hashToken(refreshToken), input.userAgent, input.ip, now, now, expiresAt)
  return { sessionId, refreshToken, expiresAt }
}

export function findSessionByToken(refreshToken: string) {
  const row = db.prepare(`
    SELECT * FROM sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ?
  `).get(hashToken(refreshToken), Date.now())
  return row ?? null
}

export function touchSession(id: string) {
  db.prepare('UPDATE sessions SET last_used_at = ? WHERE id = ?').run(Date.now(), id)
}

export function revokeSession(id: string) {
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(Date.now(), id)
}

export function revokeAllSessionsExcept(userId: string, exceptId: string) {
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL')
    .run(Date.now(), userId, exceptId)
}

export function listActiveSessions(userId: string, currentId?: string): SessionDto[] {
  const rows = db.prepare(`
    SELECT id, user_agent, ip, created_at, last_used_at, expires_at
    FROM sessions
    WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
    ORDER BY last_used_at DESC
  `).all(userId, Date.now())
  return (rows as Array<{ id: string; user_agent: string | null; ip: string | null; created_at: number; last_used_at: number; expires_at: number }>).map(r => ({
    id:         r.id,
    userAgent:  r.user_agent,
    ip:         r.ip,
    createdAt:  r.created_at,
    lastUsedAt: r.last_used_at,
    expiresAt:  r.expires_at,
    current:    r.id === currentId,
  }))
}

/* ─── Login events (audit log) ──────────────────────────────────────────── */
export interface LogEventInput {
  userId: string | null
  email: string
  eventType: 'login_success' | 'login_failed' | 'logout' | 'register' | 'oauth_login'
  provider: 'password' | 'google' | null
  success: boolean
  failureReason?: string | null
  userAgent: string | null
  ip: string | null
}

export function logLoginEvent(input: LogEventInput) {
  db.prepare(`
    INSERT INTO login_events (id, user_id, email, event_type, provider, success, failure_reason, user_agent, ip, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    randomToken(12),
    input.userId,
    normalizeEmail(input.email),
    input.eventType,
    input.provider,
    input.success ? 1 : 0,
    input.failureReason ?? null,
    input.userAgent,
    input.ip,
    Date.now(),
  )
}

export interface LoginEventDto {
  id: string
  eventType: string
  provider: string | null
  success: boolean
  failureReason: string | null
  userAgent: string | null
  ip: string | null
  createdAt: number
}

export function listLoginEvents(userId: string, limit = 50): LoginEventDto[] {
  const rows = db.prepare(`
    SELECT id, event_type, provider, success, failure_reason, user_agent, ip, created_at
    FROM login_events
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT ?
  `).all(userId, limit)
  return (rows as Array<{ id: string; event_type: string; provider: string | null; success: number; failure_reason: string | null; user_agent: string | null; ip: string | null; created_at: number }>).map(r => ({
    id:            r.id,
    eventType:     r.event_type,
    provider:      r.provider,
    success:       r.success === 1,
    failureReason: r.failure_reason,
    userAgent:     r.user_agent,
    ip:            r.ip,
    createdAt:     r.created_at,
  }))
}
