/*
 * Barrel — preserves the original `server/auth/mailer` external surface and
 * hosts the `queueEmail` backwards-compat wrapper used by older callers.
 */

import { sendEmail } from './send'
import type { SendEmailInput } from './types'

export type { MailerProviderName, SendEmailInput, MailerStatus } from './types'
export { FROM_ADDRESS, getTransporter, mailerStatus, verifyMailer } from './transport'
export { sendEmail } from './send'
export { passwordResetEmail, emailVerificationEmail } from './templates'

// Backwards-compat: keep the old queueEmail signature available so existing
// callers (server/auth/tokens.ts) still work without changes
export function queueEmail(input: SendEmailInput): { id: string } {
  // Fire-and-forget — the old API was synchronous. The new mailer might be
  // async (SMTP); we kick off the send but don't await it. The DB outbox
  // record is written synchronously inside sendEmail, so even if delivery
  // fails the audit trail exists.
  let syncResult: { id: string } = { id: 'pending' }

  const promise = sendEmail(input)
    .then(r => { syncResult = { id: r.id }; return r })
    .catch(() => syncResult)

  // For test env / sync callers, give the DB write a chance to land
  // by awaiting the very first synchronous tick of sendEmail (the DB INSERT
  // happens before any network call). We do this by intentionally NOT
  // awaiting the promise here — the INSERT inside sendEmail runs synchronously
  // before the first `await`, so by the time queueEmail returns, the outbox
  // row exists.
  void promise
  return syncResult
}
