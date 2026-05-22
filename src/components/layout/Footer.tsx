import { Link } from 'react-router-dom'
import { Fuel, Heart } from 'lucide-react'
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
                {
                  href: 'https://github.com/tounsii007/tankpilot',
                  label: 'GitHub',
                  svg: (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
                      <path d="M12 2C6.477 2 2 6.484 2 12.021c0 4.428 2.865 8.184 6.839 9.504.5.092.682-.217.682-.482 0-.237-.009-.868-.013-1.703-2.782.605-3.369-1.342-3.369-1.342-.454-1.155-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.026 2.747-1.026.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482C19.138 20.2 22 16.447 22 12.021 22 6.484 17.522 2 12 2z" />
                    </svg>
                  ),
                },
                {
                  href: '#',
                  label: 'X',
                  svg: (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                  ),
                },
              ].map(({ href, label, svg }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-all"
                >
                  {svg}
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
