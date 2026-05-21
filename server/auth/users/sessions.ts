/*
 * Session lifecycle: creating refresh-token-backed sessions, lookup by token,
 * touch/revoke individual sessions, bulk-revoke siblings, and list active.
 */

import { db } from '../../db'
import { hashToken, randomToken } from '../hash'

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
