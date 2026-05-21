// Password strength indicator (4-bar meter + label).
// Used in the SignupPage form below the password input.

import { useT } from '../../i18n/LocaleContext'

export function PasswordStrength({ pw }: { pw: string }) {
  const t = useT()
  const score = [pw.length >= 8, /[A-Z]/.test(pw), /[0-9]/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length
  const labels = ['', t('auth.pwStrengthWeak'), t('auth.pwStrengthMed'), t('auth.pwStrengthGood'), t('auth.pwStrengthStrong')]
  const colors = ['', 'oklch(0.65 0.24 25)', 'oklch(0.82 0.17 80)', 'oklch(0.70 0.18 230)', 'oklch(0.74 0.18 155)']
  if (!pw) return null
  return (
    <div className="mt-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-1 flex-1 rounded-full transition-all duration-300" style={{ background: i <= score ? colors[score] : 'var(--bg-elev-3)' }} />
        ))}
      </div>
      <p className="mt-1 text-xs" style={{ color: colors[score] }}>{labels[score]}</p>
    </div>
  )
}
