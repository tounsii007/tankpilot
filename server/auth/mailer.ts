import nodemailer, { type Transporter } from 'nodemailer'
import { db } from '../db'
import { randomToken } from './hash'

/**
 * Pluggable mail provider.
 *
 * Priority of selection (first match wins):
 *   1. SMTP_URL                           → nodemailer SMTP transport
 *   2. SMTP_HOST + SMTP_PORT + SMTP_USER  → nodemailer SMTP transport
 *   3. Fallback                           → DB + console mock
 *
 * Existing email_outbox table keeps a record of every send (or attempted send)
 * regardless of which provider is active. In dev you can read the outbox via
 * GET /api/auth/_dev/recent-emails to grab reset links etc.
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

const FROM_ADDRESS = process.env.SMTP_FROM ?? 'TankPilot <noreply@tankpilot.app>'

let cachedTransporter: Transporter | null = null
let cachedProvider:    MailerProviderName | null = null
let lastError: string | undefined

function buildTransporter(): Transporter | null {
  // Reset cached error on every attempt
  lastError = undefined

  if (process.env.SMTP_URL) {
    try {
      return nodemailer.createTransport(process.env.SMTP_URL)
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'SMTP_URL parse failed'
      return null
    }
  }
  if (process.env.SMTP_HOST) {
    try {
      return nodemailer.createTransport({
        host:   process.env.SMTP_HOST,
        port:   Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === 'true' || Number(process.env.SMTP_PORT) === 465,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? '' }
          : undefined,
      })
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'SMTP transport build failed'
      return null
    }
  }
  return null
}

function getTransporter(): { transporter: Transporter | null; provider: MailerProviderName } {
  if (cachedTransporter !== null && cachedProvider !== null) {
    return { transporter: cachedTransporter, provider: cachedProvider }
  }
  const t = buildTransporter()
  if (t) {
    cachedTransporter = t
    cachedProvider = 'smtp'
  } else {
    cachedProvider = 'mock'
  }
  return { transporter: cachedTransporter, provider: cachedProvider }
}

/** Reports current mailer state — used by /api/health/deep. */
export function mailerStatus(): MailerStatus {
  const { transporter, provider } = getTransporter()
  if (provider === 'mock') {
    return {
      provider: 'mock',
      fromAddress: FROM_ADDRESS,
      ready: true,
      reason: lastError ? `Falling back to mock: ${lastError}` : 'No SMTP env vars set (set SMTP_URL or SMTP_HOST)',
    }
  }
  return { provider: 'smtp', fromAddress: FROM_ADDRESS, ready: !!transporter }
}

/**
 * Verifies the SMTP connection is healthy. Used by /api/health/deep.
 * Doesn't actually send a message — just probes with VRFY/connect.
 */
export async function verifyMailer(): Promise<boolean> {
  const { transporter, provider } = getTransporter()
  if (provider === 'mock') return true  // mock is always "ready"
  if (!transporter) return false
  try {
    await transporter.verify()
    return true
  } catch {
    return false
  }
}

/* ─── Send ────────────────────────────────────────────────────────────────── */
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

/* ─── Templates (re-exported with same names from the old email.ts) ─────── */
export function passwordResetEmail(input: {
  email: string; resetUrl: string; expiresInMinutes: number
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
    html: simpleHtml('Passwort zurücksetzen',
      `<p>Hallo,</p>
       <p>Wir haben eine Anfrage erhalten, das Passwort für dein TankPilot-Konto zurückzusetzen.</p>
       <p><a href="${escapeHtml(input.resetUrl)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#6366f1;color:#fff;text-decoration:none;font-weight:600">Passwort zurücksetzen</a></p>
       <p style="font-size:12px;color:#666">Dieser Link ist ${input.expiresInMinutes} Minuten gültig. Wenn du diese Anfrage nicht gestellt hast, ignoriere diese E-Mail bitte.</p>`),
  }
}

export function emailVerificationEmail(input: {
  email: string; verifyUrl: string; expiresInHours: number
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
    html: simpleHtml('E-Mail bestätigen',
      `<p>Willkommen bei TankPilot!</p>
       <p>Bitte bestätige deine E-Mail-Adresse:</p>
       <p><a href="${escapeHtml(input.verifyUrl)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#22d3ee;color:#0f172a;text-decoration:none;font-weight:600">E-Mail bestätigen</a></p>
       <p style="font-size:12px;color:#666">Der Link ist ${input.expiresInHours} Stunden gültig.</p>`),
  }
}

/* ─── Internal helpers ────────────────────────────────────────────────────── */
function simpleHtml(title: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;line-height:1.5;color:#1f2937;max-width:540px;margin:32px auto;padding:0 16px">
  <div style="text-align:center;margin-bottom:24px">
    <strong style="font-size:18px">Tank<span style="background:linear-gradient(135deg,#22d3ee,#6366f1,#a855f7);-webkit-background-clip:text;background-clip:text;color:transparent">Pilot</span></strong>
  </div>
  <div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:24px">
    ${body}
  </div>
  <p style="text-align:center;font-size:11px;color:#9ca3af;margin-top:16px">© TankPilot</p>
</body></html>`
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}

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
