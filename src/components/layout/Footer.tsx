import { Link } from 'react-router-dom'
import { Fuel, Heart } from 'lucide-react'

const GithubIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
    <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
  </svg>
)

const XIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
)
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
                { icon: GithubIcon, href: 'https://github.com/tounsii007/tankpilot', label: 'GitHub' },
                { icon: XIcon,     href: '#', label: 'X' },
              ].map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-all"
                >
                  <Icon />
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
