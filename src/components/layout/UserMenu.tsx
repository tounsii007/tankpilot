// Profile avatar button + dropdown menu used in the desktop Navbar.
// Owns its own open/close state; receives user + logout callback from parent.

import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Settings, LogOut } from 'lucide-react'
import { useT } from '../../i18n/LocaleContext'
import type { AuthUser } from '../../contexts/AuthContext'

/** Two letters drawn from the user's name (or email if no name). */
function initialsOf(name: string | null, email: string): string {
  const src = name?.trim() || email
  const parts = src.split(/[\s.@_-]+/).filter(Boolean)
  const first = parts[0]?.[0] ?? '?'
  const second = parts[1]?.[0] ?? ''
  return (first + second).toUpperCase()
}

interface UserMenuProps {
  user: AuthUser
  onLogout: () => void
}

export function UserMenu({ user, onLogout }: UserMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const t = useT()

  // Close the desktop user-menu when navigating to another page
  useEffect(() => { setMenuOpen(false) }, [pathname])

  return (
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
              onClick={() => { setMenuOpen(false); onLogout() }}
              className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-[oklch(0.65_0.24_25)] hover:bg-[oklch(0.65_0.24_25/0.08)] transition-colors border-t border-[var(--border-subtle)]"
            >
              <LogOut className="h-4 w-4" />
              {t('auth.logout')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
