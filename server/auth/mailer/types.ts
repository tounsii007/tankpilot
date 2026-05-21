/*
 * Public mailer types — the input shape every template builder produces and
 * the status object exposed by the health checks.
 */

export type MailerProviderName = 'smtp' | 'mock'

export interface SendEmailInput {
  to: string
  template: 'password_reset' | 'email_verify' | 'welcome' | 'security_alert'
  subject: string
  body: string
  metadata?: Record<string, unknown>
  /** Optional HTML body — most templates are plain text only. */
  html?: string
}

export interface MailerStatus {
  provider: MailerProviderName
  fromAddress: string
  ready: boolean
  reason?: string
}
