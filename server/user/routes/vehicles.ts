/*
 * Vehicle CRUD endpoints for the authenticated user — each vehicle stores
 * make/model/fuel and consumption stats used elsewhere for cost estimates
 * and refuel logging.
 */

import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../../db'
import { requireAuth } from '../../middleware/auth'
import { parseBody } from '../../middleware/validate'
import { randomToken } from '../../auth/hash'
import type { VehicleRow } from '../db'

const router = new Hono()

/* ─── Vehicles ───────────────────────────────────────────────────────────── */
const FUEL_TYPES = ['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom'] as const
const VehicleSchema = z.object({
  icon:           z.string().min(1).max(8),
  name:           z.string().min(1).max(100),
  brand:          z.string().min(1).max(80),
  model:          z.string().min(1).max(120),
  year:           z.number().int().min(1900).max(new Date().getFullYear() + 2),
  plate:          z.string().max(20).nullable().optional(),
  fuel:           z.enum(FUEL_TYPES),
  tankSize:       z.number().min(1).max(500),
  avgConsumption: z.number().min(0).max(50),
  color:          z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#1f2937'),
})

interface VehicleDto {
  id: string
  icon: string
  name: string
  brand: string
  model: string
  year: number
  plate: string | null
  fuel: string
  tankSize: number
  avgConsumption: number
  color: string
}

function vehicleRowToDto(r: VehicleRow): VehicleDto {
  return {
    id: r.id, icon: r.icon, name: r.name, brand: r.brand, model: r.model,
    year: r.year, plate: r.plate, fuel: r.fuel,
    tankSize: r.tank_size_l, avgConsumption: r.avg_consumption, color: r.color,
  }
}

router.get('/vehicles', requireAuth, (c) => {
  const rows = db.prepare(`SELECT * FROM vehicles WHERE user_id = ? ORDER BY created_at ASC`)
    .all(c.get('userId')) as unknown as VehicleRow[]
  return c.json({ vehicles: rows.map(vehicleRowToDto) })
})

router.post('/vehicles', requireAuth, async (c) => {
  const v = await parseBody(c, VehicleSchema, { includeIssues: true })
  if (!v.ok) return v.response

  const id = randomToken(16)
  const now = Date.now()
  const veh = v.data
  db.prepare(`
    INSERT INTO vehicles
      (id, user_id, icon, name, brand, model, year, plate, fuel, tank_size_l, avg_consumption, color, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, c.get('userId'), veh.icon, veh.name, veh.brand, veh.model, veh.year,
    veh.plate ?? null, veh.fuel, veh.tankSize, veh.avgConsumption, veh.color, now, now,
  )

  const row = db.prepare(`SELECT * FROM vehicles WHERE id = ?`).get(id) as unknown as VehicleRow
  return c.json({ vehicle: vehicleRowToDto(row) }, 201)
})

router.patch('/vehicles/:id', requireAuth, async (c) => {
  const id = c.req.param('id'); if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const owner = db.prepare(`SELECT user_id FROM vehicles WHERE id = ?`).get(id) as { user_id: string } | undefined
  if (!owner || owner.user_id !== c.get('userId')) return c.json({ error: 'Nicht gefunden' }, 404)

  const v = await parseBody(c, VehicleSchema.partial(), { includeIssues: true })
  if (!v.ok) return v.response

  const updates: string[] = []
  const values: unknown[] = []
  const map: Record<string, string> = {
    icon: 'icon', name: 'name', brand: 'brand', model: 'model', year: 'year',
    plate: 'plate', fuel: 'fuel', tankSize: 'tank_size_l',
    avgConsumption: 'avg_consumption', color: 'color',
  }
  for (const [k, col] of Object.entries(map)) {
    const val = (v.data as Record<string, unknown>)[k]
    if (val !== undefined) {
      updates.push(`${col} = ?`)
      values.push(val)
    }
  }
  if (updates.length === 0) {
    const row = db.prepare(`SELECT * FROM vehicles WHERE id = ?`).get(id) as unknown as VehicleRow
    return c.json({ vehicle: vehicleRowToDto(row) })
  }
  updates.push('updated_at = ?'); values.push(Date.now())
  values.push(id)
  db.prepare(`UPDATE vehicles SET ${updates.join(', ')} WHERE id = ?`).run(...values as never[])

  const row = db.prepare(`SELECT * FROM vehicles WHERE id = ?`).get(id) as unknown as VehicleRow
  return c.json({ vehicle: vehicleRowToDto(row) })
})

router.delete('/vehicles/:id', requireAuth, (c) => {
  const id = c.req.param('id'); if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const owner = db.prepare(`SELECT user_id FROM vehicles WHERE id = ?`).get(id) as { user_id: string } | undefined
  if (!owner || owner.user_id !== c.get('userId')) return c.json({ error: 'Nicht gefunden' }, 404)
  db.prepare(`DELETE FROM vehicles WHERE id = ?`).run(id)
  return c.json({ ok: true })
})

export default router
