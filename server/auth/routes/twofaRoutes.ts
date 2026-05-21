/*
 * Two-factor authentication management endpoints.
 * Setup/enable/disable plus backup-code regeneration and a status probe.
 * Note: the login-time MFA challenge lives in ./auth.ts, not here.
 */

import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../../middleware/auth'
import { rateLimit } from '../../middleware/rateLimit'
import {
  isTwoFactorEnabled, startTwoFactorEnrollment, confirmAndEnableTwoFactor,
  disableTwoFactor, regenerateBackupCodes,
} from '../twofa'

const router = new Hono()

/* ─── 2FA management ─────────────────────────────────────────────────────── */
router.get('/2fa/status', requireAuth, (c) => {
  return c.json({ enabled: isTwoFactorEnabled(c.get('userId')) })
})

router.post('/2fa/setup',
  requireAuth,
  rateLimit({ name: '2fa-setup', max: 5, windowS: 60 * 10 }),
  async (c) => {
    try {
      const result = await startTwoFactorEnrollment(c.get('userId'))
      return c.json(result)
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : '2FA-Setup fehlgeschlagen' }, 400)
    }
  }
)

const TwoFaCodeSchema = z.object({ code: z.string().min(6).max(20) })

router.post('/2fa/enable', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = TwoFaCodeSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

  const r = confirmAndEnableTwoFactor(c.get('userId'), parsed.data.code)
  if (!r.ok) {
    const messages: Record<string, string> = {
      no_enrollment:    'Bitte zuerst /2fa/setup aufrufen',
      expired:          'Setup abgelaufen, bitte erneut starten',
      invalid_code:     'Code ungültig — prüfe deine Authenticator-App',
      already_enabled:  '2FA ist bereits aktiviert',
    }
    return c.json({ error: messages[r.reason ?? ''] ?? r.reason, reason: r.reason }, 400)
  }
  return c.json({ ok: true, backupCodes: r.backupCodes })
})

router.post('/2fa/disable', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = TwoFaCodeSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)
  const r = disableTwoFactor(c.get('userId'), parsed.data.code)
  if (!r.ok) return c.json({ error: 'Deaktivierung fehlgeschlagen', reason: r.reason }, 400)
  return c.json({ ok: true })
})

router.post('/2fa/regenerate-backup-codes', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = TwoFaCodeSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)
  const r = regenerateBackupCodes(c.get('userId'), parsed.data.code)
  if (!r.ok) return c.json({ error: 'Code ungültig (Backup-Codes nicht erlaubt)' }, 401)
  return c.json({ ok: true, codes: r.codes })
})

export default router
