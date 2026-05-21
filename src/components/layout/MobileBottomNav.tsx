import { Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Home, Map, BarChart3, Settings } from 'lucide-react'
import { useT } from '../../i18n/LocaleContext'

const TABS = [
  { href: '/',          icon: Home,      key: 'nav.home'     as const },
  { href: '/stations',  icon: Map,       key: 'nav.map'      as const },
  { href: '/dashboard', icon: BarChart3, key: 'nav.dashboard' as const },
  { href: '/settings',  icon: Settings,  key: 'nav.profile'  as const },
]

export default function MobileBottomNav() {
  const { pathname } = useLocation()
  const t = useT()

  // Hide on auth pages
  if (['/login', '/signup'].includes(pathname)) return null

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 flex md:hidden items-center justify-around glass-strong border-t border-[var(--border-default)] px-2 pb-[env(safe-area-inset-bottom,0px)]"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 4px)' }}
    >
      {TABS.map(({ href, icon: Icon, key }) => {
        const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)

        return (
          <Link
            key={href}
            to={href}
            className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 transition-colors ${
              isActive ? 'text-[oklch(0.82_0.16_200)]' : 'text-[var(--text-disabled)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {isActive && (
              <motion.div
                layoutId="mobile-nav-indicator"
                className="absolute -top-px inset-x-1/4 h-0.5 rounded-b-full bg-[oklch(0.65_0.24_252)]"
                transition={{ type: 'spring', stiffness: 500, damping: 35 }}
              />
            )}
            <Icon className={`h-5 w-5 transition-transform duration-200 ${isActive ? 'scale-110' : ''}`} />
            <span className="text-[9px] font-medium tracking-wide">{t(key)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
