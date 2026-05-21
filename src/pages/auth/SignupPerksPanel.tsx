// Left-column perks panel shown on SignupPage (desktop only).
// Self-contained: calls useT() itself and owns the PERKS list.

import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Fuel, CheckCircle2 } from 'lucide-react'
import { useT } from '../../i18n/LocaleContext'

export function SignupPerksPanel() {
  const t = useT()
  const PERKS = [
    t('auth.perks.free'),
    t('auth.perks.coverage'),
    t('auth.perks.savings'),
  ]

  return (
    <motion.div
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="hidden md:flex flex-col flex-1"
    >
      <Link to="/" className="mb-8 flex items-center gap-2.5 w-fit">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_20px_oklch(0.65_0.24_252/0.4)]">
          <Fuel className="h-5 w-5 text-white" />
        </div>
        <span className="text-lg font-bold">Tank<span className="gradient-text">Pilot</span></span>
      </Link>

      <h2 className="text-3xl font-extrabold leading-tight text-[var(--text-primary)]">
        {t('auth.signupCTA')}<br />
        <span className="gradient-text">{t('auth.signupCTA2')}</span>
      </h2>
      <p className="mt-4 text-[var(--text-secondary)] leading-relaxed">
        {t('auth.signupBlurb')}
      </p>

      <div className="mt-8 flex flex-col gap-3">
        {PERKS.map(perk => (
          <div key={perk} className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[oklch(0.74_0.18_155)]" />
            <span className="text-sm text-[var(--text-secondary)]">{perk}</span>
          </div>
        ))}
      </div>

      <div className="mt-10 flex items-center gap-3 rounded-2xl glass px-4 py-3">
        <div className="flex -space-x-2">
          {['oklch(0.82_0.16_200)', 'oklch(0.65_0.24_252)', 'oklch(0.68_0.27_340)', 'oklch(0.74_0.18_155)'].map((c, i) => (
            <div key={i} className="h-8 w-8 rounded-full border-2 border-[var(--bg-base)] flex items-center justify-center text-xs text-white font-bold" style={{ background: c }}>
              {['A', 'B', 'C', 'D'][i]}
            </div>
          ))}
        </div>
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">{t('auth.communityDrivers')}</p>
          <p className="text-xs text-[var(--text-tertiary)]">{t('auth.communityJoin')}</p>
        </div>
      </div>
    </motion.div>
  )
}
