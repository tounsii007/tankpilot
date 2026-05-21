/*
 * Login event audit log — append-only inserts plus a per-user history reader
 * used by the security/sessions UI to surface recent auth activity.
 */

import { db } from '../../db'
import { randomToken } from '../hash'
import { normalizeEmail } from './_shared'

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
