import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Lock, Eye, EyeOff, Fuel, Check, AlertCircle } from 'lucide-react'
import { Button, Input } from '../components/ui'
import { api, ApiError } from '../api/client'
import { useT } from '../i18n/LocaleContext'
import type { TFn } from '../i18n/LocaleContext'

function passwordScore(pw: string, t: TFn): { score: 0|1|2|3|4; label: string; color: string; reasons: string[] } {
  const checks = [pw.length >= 8, /[A-Z]/.test(pw), /[0-9]/.test(pw), /[^A-Za-z0-9]/.test(pw)]
  const score = checks.filter(Boolean).length as 0|1|2|3|4
  const labels = ['', t('auth.reset.strWeak'), t('auth.reset.strMedium'), t('auth.reset.strGood'), t('auth.reset.strStrong')]
  const colors = ['', 'oklch(0.65 0.24 25)', 'oklch(0.82 0.17 80)', 'oklch(0.70 0.18 230)', 'oklch(0.74 0.18 155)']
  const reasons: string[] = []
  if (!checks[0]) reasons.push(t('auth.reset.reqLength'))
  if (!checks[1]) reasons.push(t('auth.reset.reqUpper'))
  if (!checks[2]) reasons.push(t('auth.reset.reqDigit'))
  if (!checks[3]) reasons.push(t('auth.reset.reqSpecial'))
  return { score, label: labels[score], color: colors[score], reasons }
}

export default function ResetPasswordPage() {
  const t = useT()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''

  const [pw1, setPw1] = useState('')
  const [pw2, setPw2] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [errors, setErrors] = useState<{ token?: string; pw1?: string; pw2?: string; general?: string }>({})
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!token) setErrors({ token: t('auth.reset.tokenMissing') })
  }, [token, t])

  const strength = useMemo(() => passwordScore(pw1, t), [pw1, t])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!token) errs.token = t('auth.reset.tokenMissingShort')
    if (strength.score < 3) errs.pw1 = t('auth.reset.pwWeak', { reasons: strength.reasons.join(', ') })
    if (pw1 !== pw2) errs.pw2 = t('auth.reset.pwMismatch')
    setErrors(errs)
    if (Object.keys(errs).length) return

    setLoading(true)
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { token, newPassword: pw1 } })
      setDone(true)
      setTimeout(() => navigate('/login?reset=success'), 1500)
    } catch (err) {
      setErrors({ general: err instanceof ApiError ? err.message : t('auth.reset.requestFailed') })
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
          className="mb-8 flex flex-col items-center text-center"
        >
          <Link to="/" className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_28px_oklch(0.65_0.24_252/0.5)]">
            <Fuel className="h-6 w-6 text-white" />
          </Link>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('auth.reset.title')}</h1>
          <p className="mt-1.5 text-sm text-[var(--text-tertiary)]">
            {t('auth.reset.subtitle')}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="gradient-border rounded-3xl p-6 shadow-[var(--shadow-card)]"
        >
          {errors.token && (
            <div className="mb-4 rounded-xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.08)] px-3 py-2 text-xs text-[oklch(0.65_0.24_25)] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{errors.token}</p>
                <p className="mt-1 opacity-80">
                  <Link to="/forgot-password" className="underline">{t('auth.reset.requestNew')}</Link>
                </p>
              </div>
            </div>
          )}

          {done ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[oklch(0.74_0.18_155/0.15)]">
                <Check className="h-6 w-6 text-[oklch(0.74_0.18_155)]" />
              </div>
              <p className="font-semibold text-[var(--text-primary)]">{t('auth.reset.successTitle')}</p>
              <p className="mt-2 text-sm text-[var(--text-tertiary)]">
                {t('auth.reset.successBody')}
              </p>
            </motion.div>
          ) : (
            <form onSubmit={submit} noValidate className="flex flex-col gap-4">
              <div>
                <Input
                  label={t('auth.reset.pw1Label')}
                  type={showPw ? 'text' : 'password'}
                  placeholder={t('auth.reset.pw1Ph')}
                  leftIcon={<Lock />}
                  rightIcon={
                    <button type="button" onClick={() => setShowPw(v => !v)} className="cursor-pointer hover:text-[var(--text-primary)]">
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  value={pw1}
                  onChange={e => { setPw1(e.target.value); setErrors(p => ({ ...p, pw1: undefined })) }}
                  error={errors.pw1}
                  autoComplete="new-password"
                  autoFocus
                />
                {pw1 && (
                  <div className="mt-1.5">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-1 flex-1 rounded-full transition-all duration-300"
                          style={{ background: i <= strength.score ? strength.color : 'var(--bg-elev-3)' }} />
                      ))}
                    </div>
                    <p className="mt-1 text-xs" style={{ color: strength.color }}>{strength.label}</p>
                  </div>
                )}
              </div>
              <Input
                label={t('auth.reset.pw2Label')}
                type={showPw ? 'text' : 'password'}
                leftIcon={<Lock />}
                value={pw2}
                onChange={e => { setPw2(e.target.value); setErrors(p => ({ ...p, pw2: undefined })) }}
                error={errors.pw2}
                autoComplete="new-password"
              />

              {errors.general && (
                <div className="rounded-xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.08)] px-3 py-2 text-xs text-[oklch(0.65_0.24_25)]">
                  {errors.general}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                disabled={!token || strength.score < 3 || !pw2}
              >
                {t('auth.reset.submit')}
              </Button>
            </form>
          )}
        </motion.div>

        <p className="mt-5 text-center text-xs text-[var(--text-disabled)]">
          {t('auth.reset.footer')}
        </p>
      </div>
    </main>
  )
}
