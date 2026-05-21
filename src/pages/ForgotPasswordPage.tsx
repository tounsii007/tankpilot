import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, Fuel, ArrowLeft, Check, AlertCircle } from 'lucide-react'
import { Button, Input } from '../components/ui'
import { api, ApiError } from '../api/client'
import { useT } from '../i18n/LocaleContext'

export default function ForgotPasswordPage() {
  const t = useT()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [devToken, setDevToken] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError(t('auth.forgot.emailInvalid'))
      return
    }
    setLoading(true)
    try {
      const result = await api<{ ok: boolean; _dev_token?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      })
      setDone(true)
      if (result._dev_token) setDevToken(result._dev_token)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('auth.forgot.requestFailed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-24">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-32 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,oklch(0.65_0.24_252/0.22),transparent_65%)] blur-3xl animate-aurora" />
      </div>

      <div className="w-full max-w-sm">
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8 flex flex-col items-center text-center"
        >
          <Link to="/" className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_28px_oklch(0.65_0.24_252/0.5)]">
            <Fuel className="h-6 w-6 text-white" />
          </Link>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('auth.forgot.title')}</h1>
          <p className="mt-1.5 text-sm text-[var(--text-tertiary)]">
            {t('auth.forgot.subtitle')}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="gradient-border rounded-3xl p-6 shadow-[var(--shadow-card)]"
        >
          {!done ? (
            <form onSubmit={submit} noValidate className="flex flex-col gap-4">
              <Input
                label={t('auth.forgot.emailLabel')}
                type="email"
                placeholder={t('auth.forgot.emailPh')}
                leftIcon={<Mail />}
                value={email}
                onChange={e => { setEmail(e.target.value); setError(null) }}
                error={error ?? undefined}
                autoComplete="email"
                autoFocus
              />
              <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
                {t('auth.forgot.submit')}
              </Button>
            </form>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[oklch(0.74_0.18_155/0.15)]">
                <Check className="h-6 w-6 text-[oklch(0.74_0.18_155)]" />
              </div>
              <p className="font-semibold text-[var(--text-primary)]">{t('auth.forgot.sentTitle')}</p>
              <p className="mt-2 text-sm text-[var(--text-tertiary)]">
                {t('auth.forgot.sentBody')}
              </p>

              {devToken && (
                <div className="mt-4 w-full rounded-xl border border-[oklch(0.82_0.17_80/0.3)] bg-[oklch(0.82_0.17_80/0.05)] px-4 py-3 text-left">
                  <p className="text-xs font-bold uppercase tracking-wider text-[oklch(0.82_0.17_80)] mb-1.5">
                    <AlertCircle className="inline h-3 w-3 mr-1" />
                    {t('auth.forgot.devLabel')}
                  </p>
                  <p className="mb-2 text-[10px] text-[var(--text-tertiary)]">
                    {t('auth.forgot.devNote')}
                  </p>
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(devToken)}`}
                    className="block break-all text-xs text-[oklch(0.82_0.16_200)] hover:underline font-mono"
                  >
                    /reset-password?token={devToken.slice(0, 16)}…
                  </Link>
                </div>
              )}
            </motion.div>
          )}
        </motion.div>

        <p className="mt-5 text-center text-sm">
          <Link to="/login" className="inline-flex items-center gap-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('auth.forgot.backToLogin')}
          </Link>
        </p>
      </div>
    </main>
  )
}
