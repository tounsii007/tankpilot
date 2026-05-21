/*
 * Transport selection + cache. Picks SMTP_URL or SMTP_HOST configuration,
 * falls back to a mock provider, and exposes status + verify helpers.
 */

import nodemailer, { type Transporter } from 'nodemailer'
import type { MailerProviderName, MailerStatus } from './types'

export const FROM_ADDRESS = process.env.SMTP_FROM ?? 'TankPilot <noreply@tankpilot.app>'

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

export function getTransporter(): { transporter: Transporter | null; provider: MailerProviderName } {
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
