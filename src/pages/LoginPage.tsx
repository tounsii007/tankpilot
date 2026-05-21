import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, Lock, Eye, EyeOff, Fuel, ArrowRight } from 'lucide-react'
import { Button, Input, useToast } from '../components/ui'
import { useT } from '../i18n/LocaleContext'
import { useAuth } from '../contexts/AuthContext'
import { useAuthProviders } from '../hooks/useAuthProviders'
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({})
  const navigate = useNavigate()
  const toast = useToast()
  const t = useT()
  const { login, verifyMfa } = useAuth()
  const providers = useAuthProviders()
  const [searchParams] = useSearchParams()

  // After successful login, prefer the `?next=` redirect from a protected-route
  // guard; otherwise land on /dashboard. We only honor same-origin relative
  // paths starting with "/" (and not "//") to prevent open-redirect abuse.
  const nextParam = searchParams.get('next')
  const redirectTo = (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//'))
    ? nextParam
    : '/dashboard'

  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [mfaError, setMfaError] = useState<string | null>(null)
  const [mfaLoading, setMfaLoading] = useState(false)

  // Surface OAuth errors + reset-success messages from query params
  useEffect(() => {
    const err = searchParams.get('error')
    if (err) {
      const messages: Record<string, string> = {
        invalid_state:    'Sicherheits-Token ungültig oder abgelaufen. Bitte erneut versuchen.',
        oauth_failed:     'Anmeldung über Google fehlgeschlagen. Bitte erneut versuchen.',
        access_denied:    'Du hast die Anmeldung über Google abgebrochen.',
        missing_params:   'Antwort von Google war unvollständig.',
      }
      toast.error('Google-Anmeldung fehlgeschlagen', messages[err] ?? err)
    }
    if (searchParams.get('reset') === 'success') {
      toast.success('Passwort aktualisiert', 'Bitte melde dich mit deinem neuen Passwort an.')
    }
  }, [searchParams, toast])

  const validate = () => {
    const e: typeof errors = {}
    if (!email) e.email = 'E-Mail ist erforderlich.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Ungültige E-Mail-Adresse.'
    if (!password) e.password = 'Passwort ist erforderlich.'
    else if (password.length < 6) e.password = 'Mindestens 6 Zeichen.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    const result = await login(email, password)
    setLoading(false)

    if (!result.ok) {
      setErrors({ general: result.error })
      toast.error('Anmeldung fehlgeschlagen', result.error)
      return
    }

    if ('requiresMfa' in result && result.requiresMfa) {
      setMfaToken(result.mfaToken)
      return
    }

    toast.success(t('auth.toastWelcomeBack'), t('auth.toastRedirect'))
    setTimeout(() => navigate(redirectTo), 600)
  }

  const submitMfa = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mfaToken) return
    setMfaError(null)
    if (mfaCode.length < 6) {
      setMfaError('Bitte 6-stelligen Code oder Backup-Code eingeben')
      return
    }
    setMfaLoading(true)
    const r = await verifyMfa(mfaToken, mfaCode)
    setMfaLoading(false)
    if (!r.ok) {
      setMfaError(r.error)
      toast.error('MFA fehlgeschlagen', r.error)
      return
    }
    if (r.usedBackupCode) {
      toast.warning('Backup-Code verwendet', 'Bitte erstelle bei Gelegenheit neue Codes in den Einstellungen.')
    } else {
      toast.success(t('auth.toastWelcomeBack'), t('auth.toastRedirect'))
    }
    setTimeout(() => navigate(redirectTo), 600)
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-24">
      {/* Background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-32 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,oklch(0.65_0.24_252/0.22),transparent_65%)] blur-3xl animate-aurora" />
        <div className="absolute -bottom-20 -right-20 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,oklch(0.68_0.27_340/0.18),transparent_65%)] blur-3xl animate-aurora" style={{ animationDelay: '-8s' }} />
      </div>

      <div className="w-full max-w-sm">
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mb-8 flex flex-col items-center text-center"
        >
          <Link to="/" className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_28px_oklch(0.65_0.24_252/0.5)] transition-transform hover:scale-105">
            <Fuel className="h-6 w-6 text-white" />
          </Link>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('auth.welcomeBack')}</h1>
          <p className="mt-1.5 text-sm text-[var(--text-tertiary)]">
            {t('auth.noAccount')}{' '}
            <Link to="/signup" className="font-medium text-[oklch(0.82_0.16_200)] hover:underline">
              {t('auth.signupFree')}
            </Link>
          </p>
        </motion.div>

        {/* Card */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="gradient-border rounded-3xl p-6 shadow-[var(--shadow-card)]"
        >
          {/* MFA step */}
          {mfaToken ? (
            <form onSubmit={submitMfa} noValidate className="flex flex-col gap-4">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Zwei-Faktor-Code</p>
                <p className="mt-1 text-xs text-[var(--text-tertiary)]">
                  Gib den 6-stelligen Code aus deiner Authenticator-App oder einen Backup-Code ein.
                </p>
              </div>
              <input
                type="text"
                inputMode="text"
                value={mfaCode}
                onChange={e => { setMfaCode(e.target.value); setMfaError(null) }}
                placeholder="123456 oder abcde-12345"
                maxLength={20}
                autoFocus
                className="h-12 w-full rounded-xl border border-[var(--border-default)] glass px-4 text-center font-mono text-xl tabular-nums tracking-[0.3em] text-[var(--text-primary)] outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
              />
              {mfaError && (
                <div className="rounded-xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.08)] px-3 py-2 text-xs text-[oklch(0.65_0.24_25)]">
                  {mfaError}
                </div>
              )}
              <Button type="submit" variant="primary" size="lg" fullWidth loading={mfaLoading}>
                Bestätigen
              </Button>
              <button
                type="button"
                onClick={() => { setMfaToken(null); setMfaCode(''); setMfaError(null) }}
                className="text-center text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              >
                Zurück zur Anmeldung
              </button>
            </form>
          ) : (<>

          {/* Social auth */}
          {providers?.google.enabled && (
            <>
              <GoogleSignInButton
                redirectTo="/dashboard"
                mock={providers.google.mock}
                className="mb-3"
              />
              <div className="relative mb-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="text-xs text-[var(--text-disabled)]">{t('auth.orEmail')}</span>
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <Input
              label={t('auth.email')}
              type="email"
              placeholder={t('auth.emailPh')}
              leftIcon={<Mail />}
              value={email}
              onChange={e => { setEmail(e.target.value); setErrors(p => ({ ...p, email: undefined })) }}
              error={errors.email}
              autoComplete="email"
            />
            <Input
              label={t('auth.password')}
              type={showPw ? 'text' : 'password'}
              placeholder="••••••••"
              leftIcon={<Lock />}
              rightIcon={
                <button type="button" onClick={() => setShowPw(v => !v)} className="cursor-pointer hover:text-[var(--text-primary)] transition-colors">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              value={password}
              onChange={e => { setPassword(e.target.value); setErrors(p => ({ ...p, password: undefined })) }}
              error={errors.password}
              autoComplete="current-password"
            />

            {errors.general && (
              <div className="rounded-xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.08)] px-3 py-2 text-xs text-[oklch(0.65_0.24_25)]">
                {errors.general}
              </div>
            )}

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="h-3.5 w-3.5 rounded accent-[oklch(0.65_0.24_252)]" />
                <span className="text-xs text-[var(--text-tertiary)]">{t('auth.rememberMe')}</span>
              </label>
              <Link to="/forgot-password" className="text-xs text-[oklch(0.82_0.16_200)] hover:underline">
                {t('auth.forgotPw')}
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={loading}
              iconRight={!loading ? <ArrowRight /> : undefined}
              className="mt-1"
            >
              {t('auth.signIn')}
            </Button>
          </form>
          </>)}
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mt-5 text-center text-xs text-[var(--text-disabled)]"
        >
          {t('auth.acceptTerms', { terms: '', privacy: '' }).split('{')[0]}
          <Link to="#" className="underline hover:text-[var(--text-tertiary)]">{t('auth.terms')}</Link>
          {' · '}
          <Link to="#" className="underline hover:text-[var(--text-tertiary)]">{t('auth.privacy')}</Link>
        </motion.p>
      </div>
    </main>
  )
}
