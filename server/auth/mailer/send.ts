/*
 * sendEmail — writes the outbox row synchronously then delegates to the
 * cached transporter (or logs the mock message in dev).
 */

import { db } from '../../db'
import { randomToken } from '../hash'
import { FROM_ADDRESS, getTransporter } from './transport'
import type { MailerProviderName, SendEmailInput } from './types'

export async function sendEmail(input: SendEmailInput): Promise<{ id: string; provider: MailerProviderName }> {
  const id = randomToken(12)
  const now = Date.now()
  const to = input.to.trim().toLowerCase()
  const { transporter, provider } = getTransporter()

  // Persist to outbox FIRST so failures are still traceable
  db.prepare(`
    INSERT INTO email_outbox (id, to_email, template, subject, body, metadata_json, created_at, sent_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, to, input.template, input.subject, input.body,
    input.metadata ? JSON.stringify(input.metadata) : null,
    now, provider === 'mock' ? now : null,  // null sent_at on SMTP means "queued, awaiting send result"
  )

  if (provider === 'mock' || !transporter) {
    if (process.env.NODE_ENV !== 'test') {
      // eslint-disable-next-line no-console
      console.log(`\n📧 [mail mock → ${to}] ${input.subject}\n${input.body}\n`)
    }
    return { id, provider: 'mock' }
  }

  try {
    await transporter.sendMail({
      from:    FROM_ADDRESS,
      to,
      subject: input.subject,
      text:    input.body,
      html:    input.html ?? undefined,
    })
    db.prepare(`UPDATE email_outbox SET sent_at = ? WHERE id = ?`).run(Date.now(), id)
    return { id, provider: 'smtp' }
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      // eslint-disable-next-line no-console
      console.error(`[mailer] SMTP send failed for ${to}:`, err)
    }
    // Outbox row stays without sent_at — easy to retry later
    throw err
  }
}
