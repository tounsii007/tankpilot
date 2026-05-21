import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Fuel, Menu, X, Map, BarChart3, LogIn, Settings, LogOut } from 'lucide-react'
import { ThemeToggle } from '../ui/ThemeToggle'
import { NavbarLanguageSwitcher } from '../ui/NavbarLanguageSwitcher'
import { NotificationsBell } from '../notifications/NotificationsBell'
import { useT } from '../../i18n/LocaleContext'
import { useAuth } from '../../contexts/AuthContext'
import { prefetchRoute } from '../../hooks/useRoutePrefetch'

/** Two letters drawn from the user's name (or email if no name). */
function initialsOf(name: string | null, email: string): string {
  const src = name?.trim() || email
  const parts = src.split(/[\s.@_-]+/).filter(Boolean)
  const first = parts[0]?.[0] ?? '?'
  const second = parts[1]?.[0] ?? ''
  return (first + second).toUpperCase()
}

const NAV_LINKS = [
  { href: '/stations',  key: 'nav.stations'  as const, icon: Map },
  { href: '/dashboard', key: 'nav.dashboard' as const, icon: BarChart3 },
  { href: '/settings',  key: 'nav.settings'  as const, icon: Settings },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const t = useT()
  const { status, user, logout } = useAuth()
  const authed = status === 'authenticated' && user !== null

  // Close the desktop user-menu when navigating to another page
  useEffect(() => { setMenuOpen(false) }, [pathname])

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  useEffect(() => { setMobileOpen(false) }, [pathname])

  return (
    <>
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
          scrolled
            ? 'glass border-b border-[var(--border-default)] shadow-[0_8px_32px_-8px_oklch(0_0_0/0.3)]'
            : 'bg-transparent'
        }`}
      >
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-8">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_20px_oklch(0.65_0.24_252/0.4)] transition-all duration-300 group-hover:shadow-[0_0_28px_oklch(0.65_0.24_252/0.6)] group-hover:scale-110">
              <Fuel className="h-4 w-4 text-white" />
            </div>
            <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">
              Tank<span className="gradient-text">Pilot</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(({ href, key, icon: Icon }) => (
              <Link
                key={href}
                to={href}
                onMouseEnter={() => prefetchRoute(href)}
                onFocus={() => prefetchRoute(href)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                  pathname === href
                    ? 'bg-[oklch(0.65_0.24_252/0.15)] text-[oklch(0.82_0.16_200)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t(key)}
              </Link>
            ))}
          </div>

          {/* Desktop CTA */}
          <div className="hidden md:flex items-center gap-2">
            <NotificationsBell />
            <NavbarLanguageSwitcher />
            <ThemeToggle mode="icon" />
            {authed ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen(v => !v)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label={t('nav.profile')}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] text-xs font-bold text-white shadow-[0_0_18px_oklch(0.65_0.24_252/0.4)] transition-all hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[oklch(0.65_0.24_252/0.6)]"
                >
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
                  ) : (
                    initialsOf(user.fullName, user.email)
                  )}
                </button>
                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.15 }}
                      role="menu"
                      className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[var(--border-default)] glass-strong shadow-[0_18px_44px_-12px_oklch(0_0_0/0.45)] z-50"
                    >
                      <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {user.fullName ?? user.email.split('@')[0]}
                        </p>
                        <p className="text-xs text-[var(--text-tertiary)] truncate">{user.email}</p>
                      </div>
                      <Link
                        to="/settings"
                        role="menuitem"
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)] transition-colors"
                      >
                        <Settings className="h-4 w-4" />
                        {t('nav.settings')}
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => { setMenuOpen(false); void logout() }}
                        className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-[oklch(0.65_0.24_25)] hover:bg-[oklch(0.65_0.24_25/0.08)] transition-colors border-t border-[var(--border-subtle)]"
                      >
                        <LogOut className="h-4 w-4" />
                        {t('auth.logout')}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition-all hover:text-[var(--text-primary)]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t('nav.login')}
                </Link>
                <Link
                  to="/signup"
                  className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] px-4 py-2 text-sm font-semibold text-white shadow-[0_0_20px_oklch(0.65_0.24_252/0.35)] transition-all duration-300 hover:shadow-[0_0_28px_oklch(0.65_0.24_252/0.5)] hover:scale-[1.03] active:scale-[0.98]"
                >
                  <span className="relative z-10">{t('nav.signup')}</span>
                  <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full hover:translate-x-full transition-transform duration-700" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile: theme + hamburger */}
          <div className="md:hidden flex items-center gap-1">
            <ThemeToggle mode="icon" />
            <button
              onClick={() => setMobileOpen(v => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Menü"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>
      </motion.header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-0 top-[57px] z-40 glass-strong border-b border-[var(--border-default)] px-5 pb-5 pt-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map(({ href, key, icon: Icon }) => (
                <Link
                  key={href}
                  to={href}
                  className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <Icon className="h-4 w-4" />
                  {t(key)}
                </Link>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3">
                {authed ? (
                  <>
                    <div className="px-4 pb-1 text-xs text-[var(--text-tertiary)] truncate">
                      {user.email}
                    </div>
                    <button
                      type="button"
                      onClick={() => { setMobileOpen(false); void logout() }}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[oklch(0.65_0.24_25/0.4)] px-4 py-2.5 text-center text-sm font-semibold text-[oklch(0.65_0.24_25)] hover:bg-[oklch(0.65_0.24_25/0.08)] transition-colors"
                    >
                      <LogOut className="h-4 w-4" />
                      {t('auth.logout')}
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="rounded-xl border border-[var(--border-default)] px-4 py-2.5 text-center text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                      {t('nav.login')}
                    </Link>
                    <Link to="/signup" className="rounded-xl bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] px-4 py-2.5 text-center text-sm font-semibold text-white shadow-[0_0_16px_oklch(0.65_0.24_252/0.3)]">
                      {t('nav.signup')}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
