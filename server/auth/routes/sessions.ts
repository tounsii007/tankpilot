/*
 * Session management endpoints: listing active sessions, revoking individual
 * sessions, bulk-revoking other sessions, and the login-history audit feed.
 * All routes require authentication.
 */

import { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import {
  revokeSession, listActiveSessions, revokeAllSessionsExcept, listLoginEvents,
} from '../users'
import { SESSION_COOKIE } from '../cookies'
import { requireAuth } from '../../middleware/auth'

const router = new Hono()

/* ─── GET /api/auth/sessions ─────────────────────────────────────────────── */
router.get('/sessions', requireAuth, (c) => {
  const currentSid = getCookie(c, SESSION_COOKIE)
  const sessions = listActiveSessions(c.get('userId'), currentSid)
  return c.json({ sessions })
})

/* ─── DELETE /api/auth/sessions/:id ──────────────────────────────────────── */
router.delete('/sessions/:id', requireAuth, (c) => {
  const id = c.req.param('id')
  if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const userId = c.get('userId')
  const currentSid = getCookie(c, SESSION_COOKIE)
  if (id === currentSid) return c.json({ error: 'Eigene Session kann nicht über diesen Endpoint beendet werden' }, 400)

  // Verify session belongs to this user
  const sessions = listActiveSessions(userId)
  if (!sessions.find(s => s.id === id)) return c.json({ error: 'Session nicht gefunden' }, 404)

  revokeSession(id)
  return c.json({ ok: true })
})

/* ─── POST /api/auth/sessions/revoke-others ──────────────────────────────── */
router.post('/sessions/revoke-others', requireAuth, (c) => {
  const currentSid = getCookie(c, SESSION_COOKIE)
  if (!currentSid) return c.json({ error: 'Keine aktive Session' }, 400)
  revokeAllSessionsExcept(c.get('userId'), currentSid)
  return c.json({ ok: true })
})

/* ─── GET /api/auth/login-history ────────────────────────────────────────── */
router.get('/login-history', requireAuth, (c) => {
  const events = listLoginEvents(c.get('userId'), 100)
  return c.json({ events })
})

export default router
