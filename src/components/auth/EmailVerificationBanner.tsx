import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Mail, X, Check, AlertCircle } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { api, ApiError } from '../../api/client'

const DISMISS_KEY = 'tp-email-banner-dismissed'

/**
 * Sticky banner shown when the authenticated user hasn't verified their email.
 * - Resends the verification mail with one click.
 * - Can be dismissed (per browser via localStorage).
 * - In dev mode, shows the verification URL inline (so testers don't need SMTP).
 */
export function EmailVerificationBanner() {
  const { status, user, refresh } = useAuth()
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(DISMISS_KEY) === '1')
  const [sending, setSending]   = useState(false)
  const [sentMessage, setSent]  = useState<string | null>(null)
  const [devToken, setDevToken] = useState<string | null>(null)
  const [error, setError]       = useState<string | null>(null)

  // Re-check user on mount in case email_verified just changed elsewhere
  useEffect(() => { /* nothing — we rely on AuthContext's existing state */ }, [])

  if (status !== 'authenticated' || !user || user.emailVerified || dismissed) return null

  const resend = async () => {
    setSending(true)
    setError(null)
    try {
      const result = await api<{ ok: boolean; _dev_token?: string }>('/api/auth/resend-verification', {
        method: 'POST',
      })
      setSent(`Bestätigungs-Mail an ${user.email} verschickt.`)
      if (result._dev_token) setDevToken(result._dev_token)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Senden fehlgeschlagen')
    } finally {
      setSending(false)
    }
  }

  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, '1')
    setDismissed(true)
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -16 }}
        className="sticky top-16 z-30 mx-auto mt-2 max-w-7xl px-5 md:top-[68px] md:px-8"
      >
        <div className="flex items-start gap-3 rounded-2xl border border-[oklch(0.82_0.17_80/0.3)] bg-[oklch(0.82_0.17_80/0.08)] px-4 py-3 backdrop-blur-md">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[oklch(0.82_0.17_80/0.2)] text-[oklch(0.82_0.17_80)]">
            <Mail className="h-3.5 w-3.5" />
          </div>

          <div className="flex-1 min-w-0">
            {!sentMessage && !error && (
              <p className="text-sm">
                <span className="font-semibold text-[var(--text-primary)]">Bitte bestätige deine E-Mail.</span>{' '}
                <span className="text-[var(--text-secondary)]">
                  Wir haben dir einen Link an <strong>{user.email}</strong> geschickt.
                </span>
              </p>
            )}
            {sentMessage && !error && (
              <p className="text-sm text-[var(--text-secondary)] flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[oklch(0.74_0.18_155)]" />
                {sentMessage}
              </p>
            )}
            {error && (
              <p className="text-sm text-[oklch(0.65_0.24_25)] flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                {error}
              </p>
            )}

            {devToken && (
              <div className="mt-2 rounded-lg border border-[oklch(0.65_0.24_252/0.3)] bg-[oklch(0.65_0.24_252/0.06)] px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[oklch(0.82_0.16_200)]">
                  Dev-Modus
                </p>
                <a
                  href={`/verify-email?token=${encodeURIComponent(devToken)}`}
                  className="block break-all text-xs text-[oklch(0.82_0.16_200)] hover:underline font-mono"
                >
                  /verify-email?token={devToken.slice(0, 24)}…
                </a>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={resend}
              disabled={sending}
              className="rounded-lg bg-[oklch(0.82_0.17_80)] px-3 py-1.5 text-xs font-semibold text-[oklch(0.09_0.025_254)] hover:bg-[oklch(0.78_0.17_80)] disabled:opacity-60 transition-colors"
            >
              {sending ? 'Sendet…' : 'Erneut senden'}
            </button>
            <button
              onClick={dismiss}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
              aria-label="Schließen"
              title="Bis zur nächsten Browser-Session ausblenden"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
