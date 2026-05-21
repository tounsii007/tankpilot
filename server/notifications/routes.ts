import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { requireAuth } from '../middleware/auth'
import { randomToken } from '../auth/hash'
import type { PriceAlertRow, NotificationRow } from './db'

const router = new Hono()

/* ─── Notification settings ──────────────────────────────────────────────── */
interface NotifSettingsDto {
  priceAlertEnabled: boolean
  weeklyReport:      boolean
  savingsTips:       boolean
  nearbyDeals:       boolean
  appUpdates:        boolean
  channels:          Record<string, { push: boolean; email: boolean; sms: boolean }>
  quietHours:        { enabled: boolean; from: string | null; to: string | null }
}

function defaultSettings(): NotifSettingsDto {
  return {
    priceAlertEnabled: true,
    weeklyReport:      true,
    savingsTips:       true,
    nearbyDeals:       false,
    appUpdates:        false,
    channels: {
      priceAlert:   { push: true,  email: false, sms: false },
      weeklyReport: { push: false, email: true,  sms: false },
      savingsTips:  { push: true,  email: false, sms: false },
      nearbyDeals:  { push: true,  email: false, sms: false },
      appUpdates:   { push: false, email: true,  sms: false },
    },
    quietHours: { enabled: false, from: '22:00', to: '07:00' },
  }
}

function loadSettings(userId: string): NotifSettingsDto {
  const row = db.prepare(`SELECT * FROM notification_settings WHERE user_id = ?`).get(userId) as
    | { price_alert_enabled: number; weekly_report: number; savings_tips: number; nearby_deals: number; app_updates: number; channels_json: string; quiet_hours_enabled: number; quiet_hours_from: string | null; quiet_hours_to: string | null }
    | undefined
  if (!row) return defaultSettings()
  const dflt = defaultSettings()
  let channels = dflt.channels
  try {
    const parsed = JSON.parse(row.channels_json)
    if (parsed && typeof parsed === 'object') channels = { ...dflt.channels, ...parsed }
  } catch { /* keep defaults */ }
  return {
    priceAlertEnabled: row.price_alert_enabled === 1,
    weeklyReport:      row.weekly_report === 1,
    savingsTips:       row.savings_tips === 1,
    nearbyDeals:       row.nearby_deals === 1,
    appUpdates:        row.app_updates === 1,
    channels,
    quietHours: {
      enabled: row.quiet_hours_enabled === 1,
      from:    row.quiet_hours_from,
      to:      row.quiet_hours_to,
    },
  }
}

router.get('/settings', requireAuth, (c) => {
  return c.json({ settings: loadSettings(c.get('userId')) })
})

const SettingsSchema = z.object({
  priceAlertEnabled: z.boolean().optional(),
  weeklyReport:      z.boolean().optional(),
  savingsTips:       z.boolean().optional(),
  nearbyDeals:       z.boolean().optional(),
  appUpdates:        z.boolean().optional(),
  channels:          z.record(z.string(), z.object({
    push:  z.boolean(),
    email: z.boolean(),
    sms:   z.boolean(),
  })).optional(),
  quietHours: z.object({
    enabled: z.boolean(),
    from:    z.string().regex(/^\d{2}:\d{2}$/).nullable(),
    to:      z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  }).optional(),
})

router.put('/settings', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = SettingsSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)
  const userId = c.get('userId')
  const cur = loadSettings(userId)
  const next: NotifSettingsDto = {
    ...cur,
    ...parsed.data,
    channels:   parsed.data.channels   ?? cur.channels,
    quietHours: parsed.data.quietHours ?? cur.quietHours,
  }
  db.prepare(`
    INSERT INTO notification_settings
      (user_id, price_alert_enabled, weekly_report, savings_tips, nearby_deals, app_updates,
       channels_json, quiet_hours_enabled, quiet_hours_from, quiet_hours_to, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      price_alert_enabled = excluded.price_alert_enabled,
      weekly_report       = excluded.weekly_report,
      savings_tips        = excluded.savings_tips,
      nearby_deals        = excluded.nearby_deals,
      app_updates         = excluded.app_updates,
      channels_json       = excluded.channels_json,
      quiet_hours_enabled = excluded.quiet_hours_enabled,
      quiet_hours_from    = excluded.quiet_hours_from,
      quiet_hours_to      = excluded.quiet_hours_to,
      updated_at          = excluded.updated_at
  `).run(
    userId,
    next.priceAlertEnabled ? 1 : 0,
    next.weeklyReport ? 1 : 0,
    next.savingsTips ? 1 : 0,
    next.nearbyDeals ? 1 : 0,
    next.appUpdates ? 1 : 0,
    JSON.stringify(next.channels),
    next.quietHours.enabled ? 1 : 0,
    next.quietHours.from,
    next.quietHours.to,
    Date.now(),
  )
  return c.json({ settings: next })
})

/* ─── Price alerts CRUD ──────────────────────────────────────────────────── */
interface PriceAlertDto {
  id: string
  label: string | null
  fuelType: string
  targetPrice: number
  radiusKm: number
  postal: string | null
  channels: string[]
  enabled: boolean
  lastFiredAt: number | null
  createdAt: number
}

function alertRow(r: PriceAlertRow): PriceAlertDto {
  let channels: string[] = ['push']
  try { const p = JSON.parse(r.channels_json); if (Array.isArray(p)) channels = p } catch { /* */ }
  return {
    id: r.id,
    label: r.label,
    fuelType: r.fuel_type,
    targetPrice: r.target_price,
    radiusKm: r.radius_km,
    postal: r.postal,
    channels,
    enabled: r.enabled === 1,
    lastFiredAt: r.last_fired_at,
    createdAt: r.created_at,
  }
}

const AlertSchema = z.object({
  label:       z.string().max(80).nullable().optional(),
  fuelType:    z.enum(['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom']),
  targetPrice: z.number().min(0.5).max(5),
  radiusKm:    z.number().min(0.5).max(50).default(5),
  postal:      z.string().max(20).nullable().optional(),
  channels:    z.array(z.enum(['push', 'email', 'sms'])).min(1).default(['push']),
  enabled:     z.boolean().default(true),
})

router.get('/alerts', requireAuth, (c) => {
  const rows = db.prepare(`SELECT * FROM price_alerts WHERE user_id = ? ORDER BY created_at DESC`)
    .all(c.get('userId')) as unknown as PriceAlertRow[]
  return c.json({ alerts: rows.map(alertRow) })
})

router.post('/alerts', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = AlertSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig', issues: parsed.error.flatten() }, 400)
  const id = randomToken(16)
  const now = Date.now()
  const a = parsed.data
  db.prepare(`
    INSERT INTO price_alerts (id, user_id, label, fuel_type, target_price, radius_km, postal,
      channels_json, enabled, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, c.get('userId'), a.label ?? null, a.fuelType, a.targetPrice, a.radiusKm,
    a.postal ?? null, JSON.stringify(a.channels), a.enabled ? 1 : 0, now, now,
  )
  const row = db.prepare(`SELECT * FROM price_alerts WHERE id = ?`).get(id) as unknown as PriceAlertRow
  return c.json({ alert: alertRow(row) }, 201)
})

router.patch('/alerts/:id', requireAuth, async (c) => {
  const id = c.req.param('id'); if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const owner = db.prepare(`SELECT user_id FROM price_alerts WHERE id = ?`).get(id) as { user_id: string } | undefined
  if (!owner || owner.user_id !== c.get('userId')) return c.json({ error: 'Nicht gefunden' }, 404)
  const body = await c.req.json().catch(() => null)
  const parsed = AlertSchema.partial().safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

  const map: Record<string, string> = {
    label: 'label', fuelType: 'fuel_type', targetPrice: 'target_price',
    radiusKm: 'radius_km', postal: 'postal', enabled: 'enabled',
  }
  const updates: string[] = []
  const values: unknown[] = []
  for (const [k, col] of Object.entries(map)) {
    const v = (parsed.data as Record<string, unknown>)[k]
    if (v === undefined) continue
    updates.push(`${col} = ?`)
    values.push(k === 'enabled' ? (v ? 1 : 0) : v)
  }
  if (parsed.data.channels !== undefined) {
    updates.push('channels_json = ?'); values.push(JSON.stringify(parsed.data.channels))
  }
  if (updates.length === 0) {
    const row = db.prepare(`SELECT * FROM price_alerts WHERE id = ?`).get(id) as unknown as PriceAlertRow
    return c.json({ alert: alertRow(row) })
  }
  updates.push('updated_at = ?'); values.push(Date.now())
  values.push(id)
  db.prepare(`UPDATE price_alerts SET ${updates.join(', ')} WHERE id = ?`).run(...values as never[])
  const row = db.prepare(`SELECT * FROM price_alerts WHERE id = ?`).get(id) as unknown as PriceAlertRow
  return c.json({ alert: alertRow(row) })
})

router.delete('/alerts/:id', requireAuth, (c) => {
  const id = c.req.param('id'); if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const owner = db.prepare(`SELECT user_id FROM price_alerts WHERE id = ?`).get(id) as { user_id: string } | undefined
  if (!owner || owner.user_id !== c.get('userId')) return c.json({ error: 'Nicht gefunden' }, 404)
  db.prepare(`DELETE FROM price_alerts WHERE id = ?`).run(id)
  return c.json({ ok: true })
})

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
