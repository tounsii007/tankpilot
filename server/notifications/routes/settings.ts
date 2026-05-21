/*
 * Notification preferences endpoints — per-user toggles for which categories
 * are enabled, which channel (push/email/sms) delivers them, plus quiet
 * hours. Persisted in the notification_settings table, defaults applied
 * when no row exists yet.
 */

import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../../db'
import { requireAuth } from '../../middleware/auth'
import { parseBody } from '../../middleware/validate'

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
  const v = await parseBody(c, SettingsSchema)
  if (!v.ok) return v.response
  const userId = c.get('userId')
  const cur = loadSettings(userId)
  const next: NotifSettingsDto = {
    ...cur,
    ...v.data,
    channels:   v.data.channels   ?? cur.channels,
    quietHours: v.data.quietHours ?? cur.quietHours,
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

export default router
