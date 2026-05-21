import { Link } from 'react-router-dom'
import { Fuel, Github, Twitter, Heart } from 'lucide-react'
import { useT } from '../../i18n/LocaleContext'

export default function Footer() {
  const t = useT()

  const LINKS: Record<string, { labelKey: 'footer.product' | 'footer.company' | 'footer.legal'; items: { label: string; href: string }[] }> = {
    product: {
      labelKey: 'footer.product',
      items: [
        { label: t('nav.stations'),     href: '/stations' },
        { label: t('stations.sortPrice') + ' · ' + t('stations.title'), href: '/stations' },
        { label: t('nav.dashboard'),    href: '/dashboard' },
      ],
    },
    company: {
      labelKey: 'footer.company',
      items: [
        { label: 'Über uns / About', href: '#' },
        { label: 'Blog',             href: '#' },
        { label: 'Jobs',             href: '#' },
      ],
    },
    legal: {
      labelKey: 'footer.legal',
      items: [
        { label: t('auth.privacy'), href: '#' },
        { label: t('auth.terms'),   href: '#' },
        { label: 'Cookies',         href: '#' },
      ],
    },
  }

  return (
    <footer className="relative mt-24 border-t border-[var(--border-subtle)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[oklch(0.65_0.24_252/0.5)] to-transparent" />
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          {/* Brand */}
          <div className="col-span-2">
            <Link to="/" className="flex items-center gap-2.5 group w-fit">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_16px_oklch(0.65_0.24_252/0.3)]">
                <Fuel className="h-4 w-4 text-white" />
              </div>
              <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                Tank<span className="gradient-text">Pilot</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[var(--text-tertiary)]">
              {t('footer.tagline')}
            </p>
            <div className="mt-5 flex items-center gap-3">
              {[
                { icon: Github,  href: 'https://github.com/tounsii007/tankpilot', label: 'GitHub' },
                { icon: Twitter, href: '#', label: 'Twitter' },
              ].map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-all"
                >
                  <Icon className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {Object.entries(LINKS).map(([key, section]) => (
            <div key={key}>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-tertiary)]">
                {t(section.labelKey)}
              </h3>
              <ul className="flex flex-col gap-2">
                {section.items.map(({ label, href }) => (
                  <li key={label}>
                    <Link
                      to={href}
                      className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-8 sm:flex-row">
          <p className="text-xs text-[var(--text-disabled)]">
            © {new Date().getFullYear()} TankPilot. {t('footer.allRights')}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-[var(--text-disabled)]">
            {t('footer.builtWith')} <Heart className="h-3 w-3 text-[oklch(0.68_0.27_340)]" /> {t('footer.forDrivers')}
          </p>
        </div>
      </div>
    </footer>
  )
}
