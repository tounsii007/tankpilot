import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, Lock, Eye, EyeOff, User, ArrowRight } from 'lucide-react'
import { Button, Input, useToast } from '../components/ui'
import { useT } from '../i18n/LocaleContext'
import { useAuth } from '../contexts/AuthContext'
import { useAuthProviders } from '../hooks/useAuthProviders'
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton'
import { PasswordStrength } from './auth/PasswordStrength'
import { SignupPerksPanel } from './auth/SignupPerksPanel'

export default function SignupPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const navigate = useNavigate()
  const toast = useToast()
  const t = useT()
  const { register } = useAuth()
  const providers = useAuthProviders()
  const [searchParams] = useSearchParams()

  // Same open-redirect-safe `?next=` honoring as LoginPage.
  const nextParam = searchParams.get('next')
  const redirectTo = (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//'))
    ? nextParam
    : '/dashboard'

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = t('validation.nameRequired')
    if (!email) e.email = t('validation.emailRequired')
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = t('validation.emailInvalid')
    if (!password) e.password = t('validation.passwordRequired')
    else if (password.length < 8) e.password = t('validation.passwordMin8')
    if (!agreed) e.agreed = t('validation.acceptTerms')
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    const result = await register(email, password, name)
    setLoading(false)

    if (!result.ok) {
      const field = result.field === 'email' ? 'email'
                  : result.field === 'password' ? 'password'
                  : 'general'
      setErrors(prev => ({ ...prev, [field]: result.error }))
      toast.error(t('toast.registerFailed'), result.error)
      return
    }

    toast.success(t('auth.toastCreated'), t('auth.toastWelcome'))
    setTimeout(() => navigate(redirectTo), 600)
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-24">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-20 left-1/3 h-[40rem] w-[40rem] rounded-full bg-[radial-gradient(circle,oklch(0.68_0.27_340/0.18),transparent_65%)] blur-3xl animate-aurora" />
        <div className="absolute bottom-0 -left-20 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,oklch(0.65_0.24_252/0.18),transparent_65%)] blur-3xl animate-aurora" style={{ animationDelay: '-5s' }} />
      </div>

      <div className="flex w-full max-w-4xl flex-col gap-8 md:flex-row md:items-center">
        {/* Left pane – perks */}
        <SignupPerksPanel />

        {/* Right pane – form */}
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-sm mx-auto md:mx-0 md:flex-none"
        >
          <div className="gradient-border rounded-3xl p-6 shadow-[var(--shadow-card)]">
            <h1 className="mb-5 text-xl font-bold text-[var(--text-primary)]">{t('auth.createAccount')}</h1>

            {providers?.google.enabled && (
              <>
                <GoogleSignInButton
                  redirectTo="/dashboard"
                  label="Mit Google registrieren"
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
                label={t('auth.fullName')}
                type="text"
                placeholder={t('auth.fullNamePh')}
                leftIcon={<User />}
                value={name}
                onChange={e => { setName(e.target.value); setErrors(p => { const { name: _o, ...rest } = p; void _o; return rest }) }}
                error={errors.name}
                autoComplete="name"
              />
              <Input
                label={t('auth.email')}
                type="email"
                placeholder={t('auth.emailPh')}
                leftIcon={<Mail />}
                value={email}
                onChange={e => { setEmail(e.target.value); setErrors(p => { const { email: _o, ...rest } = p; void _o; return rest }) }}
                error={errors.email}
                autoComplete="email"
              />
              <div>
                <Input
                  label={t('auth.password')}
                  type={showPw ? 'text' : 'password'}
                  placeholder={t('auth.pwPh')}
                  leftIcon={<Lock />}
                  rightIcon={
                    <button type="button" onClick={() => setShowPw(v => !v)} className="cursor-pointer hover:text-[var(--text-primary)] transition-colors">
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  value={password}
                  onChange={e => { setPassword(e.target.value); setErrors(p => { const { password: _o, ...rest } = p; void _o; return rest }) }}
                  error={errors.password}
                  autoComplete="new-password"
                />
                <PasswordStrength pw={password} />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={e => { setAgreed(e.target.checked); setErrors(p => { const { agreed: _o, ...rest } = p; void _o; return rest }) }}
                  className="mt-0.5 h-3.5 w-3.5 rounded accent-[oklch(0.65_0.24_252)] shrink-0"
                />
                <span className="text-xs text-[var(--text-tertiary)]">
                  {' '}
                  <Link to="#" className="text-[oklch(0.82_0.16_200)] hover:underline">{t('auth.terms')}</Link> · {' '}
                  <Link to="#" className="text-[oklch(0.82_0.16_200)] hover:underline">{t('auth.privacy')}</Link>
                </span>
              </label>
              {errors.agreed && <p className="text-xs text-[oklch(0.65_0.24_25)]">{errors.agreed}</p>}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                iconRight={!loading ? <ArrowRight /> : undefined}
              >
                {t('auth.signupFree')}
              </Button>
            </form>

            <p className="mt-4 text-center text-xs text-[var(--text-tertiary)]">
              {t('auth.haveAccount')}{' '}
              <Link to="/login" className="font-medium text-[oklch(0.82_0.16_200)] hover:underline">
                {t('nav.login')}
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </main>
  )
}
