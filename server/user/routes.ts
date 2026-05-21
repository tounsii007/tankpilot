import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { findUserById, rowToDto, normalizeEmail, isValidEmail } from '../auth/users'
import { randomToken } from '../auth/hash'
import type { VehicleRow } from './db'
import {
  saveAvatarFromBase64, deleteAvatarByUrl,
  AvatarValidationError, PUBLIC_PATH_PREFIX,
} from './avatar'

const router = new Hono()

/* ─── Profile DTO (extends user DTO with profile fields) ────────────────── */
interface ProfileDto {
  id: string
  email: string
  emailVerified: boolean
  fullName: string | null
  avatarUrl: string | null
  oauthProvider: 'google' | null
  phone: string | null
  phoneVerified: boolean
  bio: string | null
  postal: string | null
  preferredFuel: string | null
  locale: string | null
  currency: string | null
  unit: string | null
  theme: string | null
  accent: string | null
  createdAt: number
}

function profileFor(userId: string): ProfileDto | null {
  // The users table now has the extended columns
  const row = db.prepare(`
    SELECT id, email, email_verified, full_name, avatar_url, oauth_provider,
           phone, phone_verified, bio, postal, preferred_fuel, locale, currency, unit,
           theme, accent, created_at
    FROM users WHERE id = ?
  `).get(userId) as
    | {
        id: string; email: string; email_verified: number;
        full_name: string | null; avatar_url: string | null;
        oauth_provider: string | null;
        phone: string | null; phone_verified: number;
        bio: string | null; postal: string | null;
        preferred_fuel: string | null;
        locale: string | null; currency: string | null; unit: string | null;
        theme: string | null; accent: string | null;
        created_at: number;
      }
    | undefined
  if (!row) return null
  return {
    id: row.id,
    email: row.email,
    emailVerified: row.email_verified === 1,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    oauthProvider: row.oauth_provider as 'google' | null,
    phone: row.phone,
    phoneVerified: row.phone_verified === 1,
    bio: row.bio,
    postal: row.postal,
    preferredFuel: row.preferred_fuel,
    locale: row.locale,
    currency: row.currency,
    unit: row.unit,
    theme: row.theme,
    accent: row.accent,
    createdAt: row.created_at,
  }
}

/* ─── GET /api/user/profile ──────────────────────────────────────────────── */
router.get('/profile', requireAuth, (c) => {
  const profile = profileFor(c.get('userId'))
  if (!profile) return c.json({ error: 'User not found' }, 404)
  return c.json({ profile })
})

/* ─── PATCH /api/user/profile ────────────────────────────────────────────── */
const UpdateProfileSchema = z.object({
  fullName:      z.string().min(1).max(100).optional(),
  email:         z.string().email().max(254).optional(),
  phone:         z.string().max(40).nullable().optional(),
  bio:           z.string().max(500).nullable().optional(),
  postal:        z.string().max(20).nullable().optional(),
  preferredFuel: z.enum(['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom']).nullable().optional(),
  locale:        z.enum(['de', 'en', 'fr']).optional(),
  currency:      z.enum(['EUR', 'USD', 'CHF', 'GBP']).optional(),
  unit:          z.enum(['L', 'gal']).optional(),
  theme:         z.enum(['dark', 'light', 'system']).optional(),
  // Accent stored as an oklch() CSS string — sanity-cap length + format
  accent:        z.string().max(40).regex(/^oklch\(/i).nullable().optional(),
  // Accepts: null, an existing /uploads/avatars/... URL, or a data: URL / raw base64.
  // Hard cap at ~3 MB of base64 (= ~2.25 MB binary, well over the 2 MB limit enforced
  // by saveAvatarFromBase64 — defense-in-depth against zip-bombs at the parse layer).
  avatarUrl:     z.string().max(3_000_000).nullable().optional(),
})

router.patch('/profile',
  requireAuth,
  rateLimit({ name: 'profile-update', max: 30, windowS: 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = UpdateProfileSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig', issues: parsed.error.flatten() }, 400)

    const userId = c.get('userId')
    const fields: string[] = []
    const values: unknown[] = []

    if (parsed.data.fullName !== undefined) { fields.push('full_name = ?'); values.push(parsed.data.fullName) }
    if (parsed.data.phone !== undefined) {
      fields.push('phone = ?'); values.push(parsed.data.phone ? parsed.data.phone.trim() : null)
      // Phone change = phone unverified
      fields.push('phone_verified = 0')
    }
    if (parsed.data.bio !== undefined)           { fields.push('bio = ?'); values.push(parsed.data.bio) }
    if (parsed.data.postal !== undefined)        { fields.push('postal = ?'); values.push(parsed.data.postal) }
    if (parsed.data.preferredFuel !== undefined) { fields.push('preferred_fuel = ?'); values.push(parsed.data.preferredFuel) }
    if (parsed.data.locale !== undefined)        { fields.push('locale = ?'); values.push(parsed.data.locale) }
    if (parsed.data.currency !== undefined)      { fields.push('currency = ?'); values.push(parsed.data.currency) }
    if (parsed.data.unit !== undefined)          { fields.push('unit = ?'); values.push(parsed.data.unit) }
    if (parsed.data.theme !== undefined)         { fields.push('theme = ?'); values.push(parsed.data.theme) }
    if (parsed.data.accent !== undefined)        { fields.push('accent = ?'); values.push(parsed.data.accent) }
    if (parsed.data.avatarUrl !== undefined) {
      // Three cases:
      //  1. null → user is removing their avatar
      //  2. starts with our PUBLIC_PATH_PREFIX → already a stored URL, keep as-is
      //  3. data: URL or raw base64 → write to FS, store the new URL
      let nextAvatarUrl: string | null = null
      const input = parsed.data.avatarUrl
      if (input === null) {
        nextAvatarUrl = null
      } else if (input.startsWith(PUBLIC_PATH_PREFIX)) {
        nextAvatarUrl = input
      } else if (input.startsWith('data:image/') || /^[A-Za-z0-9+/=]+$/.test(input.slice(0, 100))) {
        try {
          const result = saveAvatarFromBase64(userId, input)
          nextAvatarUrl = result.url
        } catch (err) {
          if (err instanceof AvatarValidationError) {
            const messages: Record<string, string> = {
              too_small:         'Bild zu klein',
              too_large:         'Bild zu groß (max. 2 MB)',
              unsupported_type:  'Format nicht unterstützt (nur PNG, JPEG, WebP, GIF)',
              invalid_base64:    'Ungültiges Bild-Encoding',
            }
            return c.json({ error: messages[err.reason] ?? err.reason }, 400)
          }
          throw err
        }
      } else {
        return c.json({ error: 'Ungültige Avatar-URL' }, 400)
      }

      // Cleanup old file when changing/removing
      const current = findUserById(userId)
      const oldUrl = current && 'avatar_url' in current ? (current as { avatar_url?: string | null }).avatar_url ?? null : null
      if (oldUrl && oldUrl !== nextAvatarUrl) {
        deleteAvatarByUrl(oldUrl)
      }
      fields.push('avatar_url = ?'); values.push(nextAvatarUrl)
    }

    if (parsed.data.email) {
      const newEmail = normalizeEmail(parsed.data.email)
      if (!isValidEmail(newEmail)) return c.json({ error: 'Ungültige E-Mail' }, 400)
      const existing = db.prepare(`SELECT id FROM users WHERE email = ? AND id != ?`).get(newEmail, userId) as { id: string } | undefined
      if (existing) return c.json({ error: 'E-Mail bereits vergeben' }, 409)
      const current = findUserById(userId)
      if (current && normalizeEmail(current.email) !== newEmail) {
        fields.push('email = ?'); values.push(newEmail)
        fields.push('email_verified = 0')  // requires re-verification
      }
    }

    if (fields.length === 0) {
      return c.json({ profile: profileFor(userId) })
    }

    fields.push('updated_at = ?'); values.push(Date.now())
    values.push(userId)

    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values as never[])

    return c.json({ profile: profileFor(userId) })
  }
)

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
  const body = await c.req.json().catch(() => null)
  const parsed = VehicleSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig', issues: parsed.error.flatten() }, 400)

  const id = randomToken(16)
  const now = Date.now()
  const v = parsed.data
  db.prepare(`
    INSERT INTO vehicles
      (id, user_id, icon, name, brand, model, year, plate, fuel, tank_size_l, avg_consumption, color, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, c.get('userId'), v.icon, v.name, v.brand, v.model, v.year,
    v.plate ?? null, v.fuel, v.tankSize, v.avgConsumption, v.color, now, now,
  )

  const row = db.prepare(`SELECT * FROM vehicles WHERE id = ?`).get(id) as unknown as VehicleRow
  return c.json({ vehicle: vehicleRowToDto(row) }, 201)
})

router.patch('/vehicles/:id', requireAuth, async (c) => {
  const id = c.req.param('id'); if (!id) return c.json({ error: 'ID erforderlich' }, 400)
  const owner = db.prepare(`SELECT user_id FROM vehicles WHERE id = ?`).get(id) as { user_id: string } | undefined
  if (!owner || owner.user_id !== c.get('userId')) return c.json({ error: 'Nicht gefunden' }, 404)

  const body = await c.req.json().catch(() => null)
  const parsed = VehicleSchema.partial().safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig', issues: parsed.error.flatten() }, 400)

  const updates: string[] = []
  const values: unknown[] = []
  const map: Record<string, string> = {
    icon: 'icon', name: 'name', brand: 'brand', model: 'model', year: 'year',
    plate: 'plate', fuel: 'fuel', tankSize: 'tank_size_l',
    avgConsumption: 'avg_consumption', color: 'color',
  }
  for (const [k, col] of Object.entries(map)) {
    const v = (parsed.data as Record<string, unknown>)[k]
    if (v !== undefined) {
      updates.push(`${col} = ?`)
      values.push(v)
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

// Re-export findUserById to silence unused warning
void rowToDto

export default router
