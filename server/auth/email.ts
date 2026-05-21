import { db } from '../db'
import { randomToken } from './hash'

/**
 * Email "delivery" — in dev mode we just persist to email_outbox and log.
 * In production this would be wired to Postmark / SES / Resend / etc.
 */

export interface SendEmailInput {
  to: string
  template: 'password_reset' | 'email_verify' | 'welcome'
  subject: string
  body: string
  metadata?: Record<string, unknown>
}

export function queueEmail(input: SendEmailInput): { id: string } {
  const id = randomToken(12)
  const now = Date.now()
  db.prepare(`
    INSERT INTO email_outbox (id, to_email, template, subject, body, metadata_json, created_at, sent_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, input.to.toLowerCase(), input.template, input.subject, input.body,
    input.metadata ? JSON.stringify(input.metadata) : null,
    now, now,  // immediately "sent" in dev
  )

  if (process.env.NODE_ENV !== 'test') {
    // eslint-disable-next-line no-console
    console.log(`\n📧 [email mock → ${input.to}] ${input.subject}\n${input.body}\n`)
  }
  return { id }
}

/**
 * Dev-only: list the most recent emails sent to an address.
 * Used by the frontend to surface the dev-only "Show last reset link"
 * helper banner — making it possible to test the flow without real SMTP.
 */
export function listRecentEmails(toEmail: string, limit = 5) {
  const rows = db.prepare(`
    SELECT id, template, subject, body, created_at
    FROM email_outbox
    WHERE to_email = ?
    ORDER BY created_at DESC
    LIMIT ?
  `).all(toEmail.toLowerCase(), limit) as Array<{ id: string; template: string; subject: string; body: string; created_at: number }>
  return rows
}

/* ─── Templates ──────────────────────────────────────────────────────────── */

export function passwordResetEmail(input: {
  email: string
  resetUrl: string
  expiresInMinutes: number
}): SendEmailInput {
  return {
    to: input.email,
    template: 'password_reset',
    subject: 'TankPilot — Passwort zurücksetzen',
    body: [
      'Hallo,',
      '',
      'Wir haben eine Anfrage erhalten, das Passwort für dein TankPilot-Konto zurückzusetzen.',
      '',
      'Klicke auf den folgenden Link, um ein neues Passwort festzulegen:',
      input.resetUrl,
      '',
      `Dieser Link ist ${input.expiresInMinutes} Minuten gültig.`,
      '',
      'Wenn du diese Anfrage nicht gestellt hast, ignoriere bitte diese E-Mail.',
      '',
      '— Dein TankPilot-Team',
    ].join('\n'),
  }
}

export function emailVerificationEmail(input: {
  email: string
  verifyUrl: string
  expiresInHours: number
}): SendEmailInput {
  return {
    to: input.email,
    template: 'email_verify',
    subject: 'TankPilot — Bestätige deine E-Mail-Adresse',
    body: [
      'Willkommen bei TankPilot!',
      '',
      'Bitte bestätige deine E-Mail-Adresse über den folgenden Link:',
      input.verifyUrl,
      '',
      `Der Link ist ${input.expiresInHours} Stunden gültig.`,
      '',
      '— Dein TankPilot-Team',
    ].join('\n'),
  }
}
