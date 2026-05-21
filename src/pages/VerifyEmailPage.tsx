import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, Fuel, Check, AlertCircle, Loader2 } from 'lucide-react'
import { api, ApiError } from '../api/client'

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''

  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState<string>('')

  useEffect(() => {
    if (!token) {
      setState('error')
      setMessage('Kein Verifizierungs-Token in der URL.')
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const result = await api<{ ok: boolean; email: string }>('/api/auth/verify-email', {
          method: 'POST', body: { token },
        })
        if (cancelled) return
        setState('success')
        setMessage(`E-Mail ${result.email} wurde bestätigt.`)
        setTimeout(() => navigate('/dashboard'), 2000)
      } catch (err) {
        if (cancelled) return
        setState('error')
        setMessage(err instanceof ApiError ? err.message : 'Verifizierung fehlgeschlagen')
      }
    })()
    return () => { cancelled = true }
  }, [token, navigate])

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-24">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-32 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,oklch(0.65_0.24_252/0.22),transparent_65%)] blur-3xl animate-aurora" />
      </div>

      <div className="w-full max-w-sm">
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col items-center text-center"
        >
          <Link to="/" className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_28px_oklch(0.65_0.24_252/0.5)]">
            <Fuel className="h-6 w-6 text-white" />
          </Link>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">E-Mail-Bestätigung</h1>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="gradient-border rounded-3xl p-8 shadow-[var(--shadow-card)] text-center"
        >
          {state === 'loading' && (
            <>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[oklch(0.65_0.24_252/0.15)]">
                <Loader2 className="h-6 w-6 text-[oklch(0.82_0.16_200)] animate-spin" />
              </div>
              <p className="font-semibold text-[var(--text-primary)]">Wird verifiziert…</p>
              <p className="mt-2 text-sm text-[var(--text-tertiary)]">Einen Moment bitte.</p>
            </>
          )}
          {state === 'success' && (
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[oklch(0.74_0.18_155/0.15)]">
                <Check className="h-6 w-6 text-[oklch(0.74_0.18_155)]" />
              </div>
              <p className="font-semibold text-[var(--text-primary)]">E-Mail bestätigt 🎉</p>
              <p className="mt-2 text-sm text-[var(--text-tertiary)]">{message}</p>
              <p className="mt-2 text-xs text-[var(--text-disabled)]">Du wirst gleich zum Dashboard weitergeleitet…</p>
            </motion.div>
          )}
          {state === 'error' && (
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[oklch(0.65_0.24_25/0.15)]">
                <AlertCircle className="h-6 w-6 text-[oklch(0.65_0.24_25)]" />
              </div>
              <p className="font-semibold text-[var(--text-primary)]">Bestätigung fehlgeschlagen</p>
              <p className="mt-2 text-sm text-[var(--text-tertiary)]">{message}</p>
              <p className="mt-4">
                <Link to="/settings" className="text-sm text-[oklch(0.82_0.16_200)] hover:underline inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  Neue Bestätigungs-Mail anfordern
                </Link>
              </p>
            </motion.div>
          )}
        </motion.div>
      </div>
    </main>
  )
}
