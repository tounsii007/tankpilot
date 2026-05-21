import { createContext, useContext, useEffect, useState, useMemo, type ReactNode } from 'react'
import { de, type TranslationKey } from './locales/de'
import { en } from './locales/en'
import { fr } from './locales/fr'

export type Locale = 'de' | 'en' | 'fr'

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = { de, en, fr }
const SUPPORTED: Locale[] = ['de', 'en', 'fr']

export type TFn = (key: TranslationKey, vars?: Record<string, string | number>) => string

interface LocaleContextValue {
  locale: Locale
  setLocale: (l: Locale) => void
  t: TFn
}

const LocaleCtx = createContext<LocaleContextValue>({
  locale: 'de',
  setLocale: () => {},
  t: (k) => k,
})

function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'de'
  const stored = localStorage.getItem('tp-locale') as Locale | null
  if (stored && SUPPORTED.includes(stored)) return stored
  const browser = navigator.language.slice(0, 2).toLowerCase() as Locale
  if (SUPPORTED.includes(browser)) return browser
  return 'de'
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => detectInitialLocale())

  useEffect(() => {
    localStorage.setItem('tp-locale', locale)
    document.documentElement.lang = locale
  }, [locale])

  const t: TFn = useMemo(() => (key, vars) => {
    let str = DICTIONARIES[locale][key] ?? DICTIONARIES.de[key] ?? key
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replace(`{${k}}`, String(v))
      }
    }
    return str
  }, [locale])

  return (
    <LocaleCtx.Provider value={{ locale, setLocale: setLocaleState, t }}>
      {children}
    </LocaleCtx.Provider>
  )
}

export function useLocale() {
  return useContext(LocaleCtx)
}

export function useT(): TFn {
  return useContext(LocaleCtx).t
}
