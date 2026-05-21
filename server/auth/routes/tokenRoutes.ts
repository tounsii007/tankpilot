/*
 * One-shot token endpoints: password reset (forgot/reset) and
 * email verification (resend + verify). Issues, validates, and
 * consumes tokens via ../tokens.
 */

import { Hono } from 'hono'
import { z } from 'zod'
import { logLoginEvent } from '../users'
import { requireAuth } from '../../middleware/auth'
import { rateLimit } from '../../middleware/rateLimit'
import { issuePasswordReset, consumePasswordReset, issueEmailVerification, consumeEmailVerification } from '../tokens'
import { FRONT_BASE, clientIp } from './_shared'

const router = new Hono()

/* ─── Password reset ─────────────────────────────────────────────────────── */
const ForgotSchema = z.object({ email: z.string().email().max(254) })

router.post('/forgot-password',
  rateLimit({ name: 'forgot', max: 5, windowS: 60 * 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = ForgotSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

    const result = issuePasswordReset({
      email: parsed.data.email,
      resetUrlBase: `${FRONT_BASE}/reset-password`,
    })

    // Always 200 — don't reveal whether the email is registered.
    // In dev we surface the token so the UI can show a "Show last reset link" helper.
    return c.json({
      ok: true,
      message: 'Wenn ein Konto mit dieser E-Mail existiert, haben wir eine Anleitung verschickt.',
      ...(result.tokenForDev ? { _dev_token: result.tokenForDev } : {}),
    })
  }
)

const ResetSchema = z.object({
  token:       z.string().min(8).max(128),
  newPassword: z.string().min(8).max(128),
})

router.post('/reset-password',
  rateLimit({ name: 'reset', max: 10, windowS: 60 * 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = ResetSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

    const result = await consumePasswordReset(parsed.data)
    if (!result.ok) {
      const messages: Record<string, string> = {
        invalid:        'Reset-Link ungültig.',
        expired:        'Reset-Link abgelaufen. Bitte einen neuen anfordern.',
        used:           'Reset-Link wurde bereits verwendet.',
        weak_password:  result.passwordReasons?.join(', ') ?? 'Passwort zu schwach.',
      }
      return c.json({ error: messages[result.reason] ?? result.reason, reason: result.reason }, 400)
    }

    logLoginEvent({
      userId: result.userId, email: result.email, eventType: 'login_success',
      provider: 'password', success: true,
      failureReason: 'password_reset',
      userAgent: c.req.header('user-agent') ?? null, ip: clientIp(c),
    })

    return c.json({ ok: true })
  }
)

/* ─── Email verification ─────────────────────────────────────────────────── */
const VerifyTokenSchema = z.object({ token: z.string().min(8).max(128) })

router.get('/verify-email', (c) => {
  const token = c.req.query('token') ?? ''
  if (!token) return c.json({ error: 'Token fehlt' }, 400)
  const result = consumeEmailVerification(token)
  if (!result.ok) {
    const messages: Record<string, string> = {
      invalid: 'Bestätigungs-Link ungültig.',
      expired: 'Bestätigungs-Link abgelaufen.',
      used:    'Bestätigungs-Link wurde bereits verwendet.',
    }
    return c.json({ error: messages[result.reason], reason: result.reason }, 400)
  }
  return c.json({ ok: true, email: result.email })
})

router.post('/verify-email', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = VerifyTokenSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)
  const result = consumeEmailVerification(parsed.data.token)
  if (!result.ok) return c.json({ error: 'Bestätigung fehlgeschlagen', reason: result.reason }, 400)
  return c.json({ ok: true, email: result.email })
})

router.post('/resend-verification',
  requireAuth,
  rateLimit({ name: 'resend-verify', max: 3, windowS: 60 * 60 }),
  (c) => {
    const userId = c.get('userId')
    const result = issueEmailVerification({
      userId,
      verifyUrlBase: `${FRONT_BASE}/verify-email`,
    })
    if (!result.ok) {
      return c.json({ error: result.reason }, 400)
    }
    return c.json({
      ok: true,
      ...(result.tokenForDev ? { _dev_token: result.tokenForDev } : {}),
    })
  }
)

export default router
