import { db } from '../db'

/**
 * Inbox reader helpers. The actual send is implemented in mailer.ts —
 * this module only exposes read-only access to the email_outbox table
 * (used by the dev-mode "show last reset link" banner and the deep
 * health check).
 *
 * NOTE: queueEmail + template builders moved to mailer.ts in iter 15
 *       to make the provider pluggable (real SMTP vs mock).
 *       If you need them, re-import from './mailer'.
 */

export function listRecentEmails(toEmail: string, limit = 5) {
  const rows = db.prepare(`
    SELECT id, template, subject, body, created_at, sent_at
    FROM email_outbox
    WHERE to_email = ?
    ORDER BY created_at DESC
    LIMIT ?
  `).all(toEmail.toLowerCase(), limit) as Array<{
    id: string; template: string; subject: string; body: string
    created_at: number; sent_at: number | null
  }>
  return rows
}

/** Counts of unsent emails (sent_at IS NULL) — for /health/deep. */
export function pendingEmailCount(): number {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM email_outbox WHERE sent_at IS NULL`).get() as { n: number }
  return row.n
}
