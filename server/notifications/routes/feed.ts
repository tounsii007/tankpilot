/*
 * In-app notifications feed — list, mark-read (single + bulk) and delete.
 * Mounted at the root of /api/notifications so GET / returns the feed.
 */

import { Hono } from 'hono'
import { db } from '../../db'
import { requireAuth } from '../../middleware/auth'
import type { NotificationRow } from '../db'

const router = new Hono()

/* ─── In-app notifications feed ──────────────────────────────────────────── */
interface NotificationDto {
  id: string
  type: string
  severity: 'info' | 'success' | 'warning' | 'danger'
  title: string
  body: string | null
  actionUrl: string | null
  read: boolean
  createdAt: number
}

function notifRow(r: NotificationRow): NotificationDto {
  return {
    id: r.id, type: r.type, severity: r.severity,
    title: r.title, body: r.body, actionUrl: r.action_url,
    read: r.read_at !== null, createdAt: r.created_at,
  }
}

router.get('/', requireAuth, (c) => {
  const limit = Math.min(parseInt(c.req.query('limit') ?? '50', 10), 200)
  const unreadOnly = c.req.query('unreadOnly') === 'true'
  const rows = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ?
    ${unreadOnly ? 'AND read_at IS NULL' : ''}
    ORDER BY created_at DESC LIMIT ?
  `).all(c.get('userId'), limit) as unknown as NotificationRow[]

  const unreadCount = (db.prepare(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL`)
    .get(c.get('userId')) as { n: number }).n

  return c.json({ notifications: rows.map(notifRow), unreadCount })
})

router.post('/:id/read', requireAuth, (c) => {
  const id = c.req.param('id'); if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const owner = db.prepare(`SELECT user_id FROM notifications WHERE id = ?`).get(id) as { user_id: string } | undefined
  if (!owner || owner.user_id !== c.get('userId')) return c.json({ error: 'Nicht gefunden' }, 404)
  db.prepare(`UPDATE notifications SET read_at = ? WHERE id = ? AND read_at IS NULL`).run(Date.now(), id)
  return c.json({ ok: true })
})

router.post('/read-all', requireAuth, (c) => {
  db.prepare(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL`)
    .run(Date.now(), c.get('userId'))
  return c.json({ ok: true })
})

router.delete('/:id', requireAuth, (c) => {
  const id = c.req.param('id'); if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const owner = db.prepare(`SELECT user_id FROM notifications WHERE id = ?`).get(id) as { user_id: string } | undefined
  if (!owner || owner.user_id !== c.get('userId')) return c.json({ error: 'Nicht gefunden' }, 404)
  db.prepare(`DELETE FROM notifications WHERE id = ?`).run(id)
  return c.json({ ok: true })
})

export default router
