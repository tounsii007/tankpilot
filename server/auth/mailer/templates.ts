/*
 * Email body builders. Each template returns a SendEmailInput ready to be
 * passed to sendEmail/queueEmail. HTML helpers live alongside as privates.
 */

import type { SendEmailInput } from './types'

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
