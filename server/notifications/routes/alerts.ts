/*
 * Price-alert CRUD endpoints. Each alert is owned by a user and combines a
 * fuel type, target price and search radius; the matcher elsewhere fires
 * notifications when a nearby station drops below the target.
 */

import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../../db'
import { requireAuth } from '../../middleware/auth'
import { parseBody } from '../../middleware/validate'
import { randomToken } from '../../auth/hash'
import type { PriceAlertRow } from '../db'

const router = new Hono()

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
  const v = await parseBody(c, AlertSchema, { includeIssues: true })
  if (!v.ok) return v.response
  const id = randomToken(16)
  const now = Date.now()
  const a = v.data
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
  const v = await parseBody(c, AlertSchema.partial())
  if (!v.ok) return v.response

  const map: Record<string, string> = {
    label: 'label', fuelType: 'fuel_type', targetPrice: 'target_price',
    radiusKm: 'radius_km', postal: 'postal', enabled: 'enabled',
  }
  const updates: string[] = []
  const values: unknown[] = []
  for (const [k, col] of Object.entries(map)) {
    const val = (v.data as Record<string, unknown>)[k]
    if (val === undefined) continue
    updates.push(`${col} = ?`)
    values.push(k === 'enabled' ? (val ? 1 : 0) : val)
  }
  if (v.data.channels !== undefined) {
    updates.push('channels_json = ?'); values.push(JSON.stringify(v.data.channels))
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

export default router
