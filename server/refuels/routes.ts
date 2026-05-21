import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { requireAuth } from '../middleware/auth'
import { randomToken } from '../auth/hash'
import type { RefuelRow } from './db'

const router = new Hono()

interface RefuelDto {
  id: string
  vehicleId: string | null
  fuelType: string
  liters: number
  pricePerLiter: number
  totalCost: number
  stationName: string | null
  stationBrand: string | null
  odometerKm: number | null
  notes: string | null
  refueledAt: number
  createdAt: number
}

function rowToDto(r: RefuelRow): RefuelDto {
  return {
    id: r.id, vehicleId: r.vehicle_id, fuelType: r.fuel_type,
    liters: r.liters, pricePerLiter: r.price_per_liter, totalCost: r.total_cost,
    stationName: r.station_name, stationBrand: r.station_brand,
    odometerKm: r.odometer_km, notes: r.notes,
    refueledAt: r.refueled_at, createdAt: r.created_at,
  }
}

const FUEL_TYPES = ['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom'] as const
const RefuelSchema = z.object({
  vehicleId:     z.string().min(1).nullable().optional(),
  fuelType:      z.enum(FUEL_TYPES),
  liters:        z.number().min(0.1).max(500),
  pricePerLiter: z.number().min(0).max(10),
  stationName:   z.string().max(120).nullable().optional(),
  stationBrand:  z.string().max(40).nullable().optional(),
  odometerKm:    z.number().int().min(0).max(2_000_000).nullable().optional(),
  notes:         z.string().max(500).nullable().optional(),
  refueledAt:    z.number().int().optional(),  // defaults to now
})

/* ─── GET /api/refuels ───────────────────────────────────────────────────── */
router.get('/', requireAuth, (c) => {
  const limit = Math.min(parseInt(c.req.query('limit') ?? '500', 10), 1000)
  const since = c.req.query('since') ? parseInt(c.req.query('since')!, 10) : 0
  const rows = db.prepare(`
    SELECT * FROM refuels
    WHERE user_id = ? AND refueled_at >= ?
    ORDER BY refueled_at DESC LIMIT ?
  `).all(c.get('userId'), since, limit) as unknown as RefuelRow[]
  return c.json({ refuels: rows.map(rowToDto) })
})

/* ─── POST /api/refuels ──────────────────────────────────────────────────── */
router.post('/', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = RefuelSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig', issues: parsed.error.flatten() }, 400)

  // Verify vehicle ownership if provided
  if (parsed.data.vehicleId) {
    const owner = db.prepare(`SELECT user_id FROM vehicles WHERE id = ?`).get(parsed.data.vehicleId) as { user_id: string } | undefined
    if (!owner || owner.user_id !== c.get('userId')) {
      return c.json({ error: 'Fahrzeug nicht gefunden' }, 404)
    }
  }

  const id = randomToken(16)
  const now = Date.now()
  const refueledAt = parsed.data.refueledAt ?? now
  const totalCost = +(parsed.data.liters * parsed.data.pricePerLiter).toFixed(2)

  db.prepare(`
    INSERT INTO refuels
      (id, user_id, vehicle_id, fuel_type, liters, price_per_liter, total_cost,
       station_name, station_brand, odometer_km, notes, refueled_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, c.get('userId'), parsed.data.vehicleId ?? null, parsed.data.fuelType,
    parsed.data.liters, parsed.data.pricePerLiter, totalCost,
    parsed.data.stationName ?? null, parsed.data.stationBrand ?? null,
    parsed.data.odometerKm ?? null, parsed.data.notes ?? null,
    refueledAt, now,
  )

  const row = db.prepare(`SELECT * FROM refuels WHERE id = ?`).get(id) as unknown as RefuelRow
  return c.json({ refuel: rowToDto(row) }, 201)
})

/* ─── DELETE /api/refuels/:id ────────────────────────────────────────────── */
router.delete('/:id', requireAuth, (c) => {
  const id = c.req.param('id'); if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const owner = db.prepare(`SELECT user_id FROM refuels WHERE id = ?`).get(id) as { user_id: string } | undefined
  if (!owner || owner.user_id !== c.get('userId')) return c.json({ error: 'Nicht gefunden' }, 404)
  db.prepare(`DELETE FROM refuels WHERE id = ?`).run(id)
  return c.json({ ok: true })
})

/* ─── GET /api/refuels/stats ─────────────────────────────────────────────── */
/**
 * Computes aggregate stats for the dashboard:
 * - Current-month total cost, liters, refuels
 * - Previous-month for comparison
 * - Average price per litre
 * - Fuel-type split (current month)
 * - Weekly buckets (last 8 weeks)
 * - 30-day E10 price history (daily lowest)
 */
router.get('/stats', requireAuth, (c) => {
  const userId = c.get('userId')
  const now = Date.now()
  const monthStart = monthStartOf(now)
  const prevMonthStart = monthStartOf(monthStart - 1)

  const monthStats = aggregate(userId, monthStart, monthStart === now ? now : monthEndOf(monthStart))
  const prevStats  = aggregate(userId, prevMonthStart, monthStart)

  // CO2 estimate: petrol ~2.31 kg CO2 / L, diesel ~2.65 kg / L
  const co2EstimateKg = (() => {
    const rows = db.prepare(`
      SELECT fuel_type, SUM(liters) AS total
      FROM refuels WHERE user_id = ? AND refueled_at >= ?
      GROUP BY fuel_type
    `).all(userId, monthStart) as Array<{ fuel_type: string; total: number }>
    return rows.reduce((sum, r) => {
      const factor = /Diesel/i.test(r.fuel_type) ? 2.65 : /Strom/i.test(r.fuel_type) ? 0.4 : 2.31
      return sum + r.total * factor
    }, 0)
  })()

  // Fuel split (current month)
  const fuelSplit = db.prepare(`
    SELECT fuel_type AS name, SUM(liters) AS value
    FROM refuels WHERE user_id = ? AND refueled_at >= ?
    GROUP BY fuel_type
    ORDER BY value DESC
  `).all(userId, monthStart) as Array<{ name: string; value: number }>

  // Weekly buckets (8 weeks back, ISO week)
  const eightWeeksAgo = now - 8 * 7 * 86400_000
  const weekRows = db.prepare(`
    SELECT refueled_at FROM refuels WHERE user_id = ? AND refueled_at >= ?
  `).all(userId, eightWeeksAgo) as Array<{ refueled_at: number }>
  const weekBuckets: Record<string, number> = {}
  for (let i = 7; i >= 0; i--) {
    const wStart = isoWeekStart(now - i * 7 * 86400_000)
    weekBuckets[String(wStart)] = 0
  }
  for (const r of weekRows) {
    const k = String(isoWeekStart(r.refueled_at))
    if (k in weekBuckets) weekBuckets[k]++
  }
  const weekly = Object.entries(weekBuckets).map(([ts, count]) => ({
    weekStart: Number(ts), count,
  }))

  // Last 30 days price history (lowest E10 price per day)
  const thirtyDaysAgo = now - 30 * 86400_000
  const priceRows = db.prepare(`
    SELECT refueled_at, price_per_liter, fuel_type
    FROM refuels
    WHERE user_id = ? AND refueled_at >= ? AND fuel_type = 'E10'
    ORDER BY refueled_at ASC
  `).all(userId, thirtyDaysAgo) as Array<{ refueled_at: number; price_per_liter: number }>
  const dailyMin = new Map<string, number>()
  for (const r of priceRows) {
    const day = new Date(r.refueled_at).toISOString().slice(0, 10)
    const cur = dailyMin.get(day)
    if (cur == null || r.price_per_liter < cur) dailyMin.set(day, r.price_per_liter)
  }
  const priceHistory = Array.from(dailyMin, ([day, price]) => ({ day, price }))

  // Last 6 months totals (line chart)
  const months: Array<{ month: string; cost: number; liters: number }> = []
  for (let i = 5; i >= 0; i--) {
    const ms = monthStartOf(now - i * 30 * 86400_000)
    const me = i === 0 ? now : monthStartOf(now - (i - 1) * 30 * 86400_000)
    const agg = aggregate(userId, ms, me)
    months.push({
      month: new Date(ms).toLocaleDateString('de-DE', { month: 'short' }),
      cost: agg.totalCost,
      liters: agg.totalLiters,
    })
  }

  return c.json({
    currentMonth: monthStats,
    previousMonth: prevStats,
    co2EstimateKg: +co2EstimateKg.toFixed(1),
    fuelSplit,
    weekly,
    priceHistory,
    monthlyTotals: months,
  })
})

function aggregate(userId: string, fromMs: number, toMs: number) {
  const row = db.prepare(`
    SELECT
      COALESCE(SUM(total_cost), 0)   AS total_cost,
      COALESCE(SUM(liters), 0)       AS total_liters,
      COUNT(*)                       AS refuel_count,
      COALESCE(AVG(price_per_liter), 0) AS avg_ppl
    FROM refuels WHERE user_id = ? AND refueled_at >= ? AND refueled_at < ?
  `).get(userId, fromMs, toMs) as { total_cost: number; total_liters: number; refuel_count: number; avg_ppl: number }
  return {
    totalCost:   +row.total_cost.toFixed(2),
    totalLiters: +row.total_liters.toFixed(2),
    refuelCount: row.refuel_count,
    avgPricePerLiter: +row.avg_ppl.toFixed(3),
  }
}

function monthStartOf(ms: number): number {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
}

function monthEndOf(monthStart: number): number {
  const d = new Date(monthStart)
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()
}

function isoWeekStart(ms: number): number {
  const d = new Date(ms)
  const day = d.getDay() || 7  // 1..7, Monday=1, Sunday=7
  d.setDate(d.getDate() - day + 1)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export default router
