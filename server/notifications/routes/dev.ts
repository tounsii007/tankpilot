/*
 * DEV-only helper endpoint for seeding sample notifications so the in-app
 * feed UI can be exercised without waiting for real triggers. Blocked in
 * production via NODE_ENV check.
 */

import { Hono } from 'hono'
import { db } from '../../db'
import { requireAuth } from '../../middleware/auth'
import { randomToken } from '../../auth/hash'
import type { NotificationRow } from '../db'

const router = new Hono()

/**
 * DEV-only helper to seed a few notifications so the UI is testable
 * without waiting for real triggers (price-drop, weekly-report, …).
 */
router.post('/_dev/seed', requireAuth, (c) => {
  if (process.env.NODE_ENV === 'production') return c.json({ error: 'Not available' }, 404)
  const userId = c.get('userId')
  const now = Date.now()
  const samples: Array<{ type: string; severity: NotificationRow['severity']; title: string; body: string }> = [
    { type: 'price_alert',  severity: 'success', title: 'Preisalarm: E10 unter 1,70 €',  body: 'Jet Budget Station (0,9 km) ist bei 1,679 € — 6 Cent unter deinem Ziel.' },
    { type: 'tip',          severity: 'info',    title: 'Spar-Tipp', body: 'Tanke aktuell günstiger zwischen 19:00 und 22:00 Uhr.' },
    { type: 'subscription', severity: 'info',    title: 'Plus-Testphase startet', body: 'Du hast 7 Tage Plus kostenlos zum Ausprobieren.' },
    { type: 'system',       severity: 'warning', title: 'Anmeldung von neuem Gerät', body: 'Neue Anmeldung von Chrome auf macOS in München.' },
  ]
  for (const s of samples) {
    db.prepare(`
      INSERT INTO notifications (id, user_id, type, severity, title, body, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(randomToken(12), userId, s.type, s.severity, s.title, s.body, now - Math.floor(Math.random() * 86400_000))
  }
  return c.json({ ok: true, seeded: samples.length })
})

export default router
