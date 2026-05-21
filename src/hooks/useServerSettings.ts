import { useEffect, useRef } from 'react'
import { api } from '../api/client'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { useLocale, type Locale } from '../i18n/LocaleContext'

/**
 * Bidirectional sync between client preferences and the server profile.
 *
 * - When authenticated, fetch the user's stored locale/currency/unit/theme/accent
 *   on first mount and apply them locally.
 * - When any preference changes locally (debounced), persist to /api/user/profile.
 *
 * Local fallback: when unauthenticated, every preference still lives in
 * localStorage exactly as before (so the dev experience is identical).
 */

interface SettingsProfile {
  locale:   Locale | null
  currency: string | null
  unit:     string | null
  theme:    'dark' | 'light' | 'system' | null
  accent:   string | null
}

const DEBOUNCE_MS = 600

export function useServerSettings() {
  const { status } = useAuth()
  const { theme, setTheme } = useTheme()
  const { locale, setLocale } = useLocale()
  const initialApplied = useRef(false)
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSent = useRef<Partial<SettingsProfile>>({})

  // 1) On first authentication, pull server prefs and apply locally
  useEffect(() => {
    if (status !== 'authenticated' || initialApplied.current) return
    initialApplied.current = true

    api<{ profile: { locale?: Locale | null; currency?: string | null; unit?: string | null; theme?: 'dark'|'light'|'system'|null; accent?: string | null } }>('/api/user/profile')
      .then(({ profile }) => {
        // Apply only if the server has a value AND it differs from the current state.
        // Skip if the user hasn't picked anything yet (server values are null).
        if (profile.locale && profile.locale !== locale) setLocale(profile.locale)
        if (profile.theme && profile.theme !== theme) setTheme(profile.theme)
        if (profile.currency) localStorage.setItem('tp-currency', profile.currency)
        if (profile.unit)     localStorage.setItem('tp-unit',     profile.unit)
        if (profile.accent) {
          localStorage.setItem('tp-accent', profile.accent)
          document.documentElement.style.setProperty('--accent', profile.accent)
        }
        lastSent.current = profile
      })
      .catch(() => { /* ignore */ })
  }, [status])  // eslint-disable-line react-hooks/exhaustive-deps

  // 2) Persist local changes back to the server (debounced)
  useEffect(() => {
    if (status !== 'authenticated' || !initialApplied.current) return

    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => {
      const currency = localStorage.getItem('tp-currency')
      const unit     = localStorage.getItem('tp-unit')
      const accent   = localStorage.getItem('tp-accent')

      const candidate: Partial<SettingsProfile> = {
        locale,
        currency: currency ?? null,
        unit:     unit ?? null,
        theme,
        accent:   accent ?? null,
      }

      // Compare with what was last sent — avoid unneeded PATCH calls
      const last = lastSent.current
      const diff: Partial<SettingsProfile> = {}
      for (const [k, v] of Object.entries(candidate) as [keyof SettingsProfile, SettingsProfile[keyof SettingsProfile]][]) {
        if (last[k] !== v) (diff as Record<string, unknown>)[k] = v
      }

      if (Object.keys(diff).length === 0) return

      api('/api/user/profile', { method: 'PATCH', body: diff })
        .then(() => { lastSent.current = { ...last, ...diff } })
        .catch(() => { /* ignore — UI already updated locally */ })
    }, DEBOUNCE_MS)

    return () => { if (debounceTimer.current) clearTimeout(debounceTimer.current) }
  }, [status, locale, theme])  // localStorage keys are read every tick; theme/locale changes drive the diff
}
