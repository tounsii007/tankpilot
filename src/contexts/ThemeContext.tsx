import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

type Theme = 'dark' | 'light' | 'system'

interface ThemeContextValue {
  theme: Theme
  resolved: 'dark' | 'light'
  setTheme: (t: Theme) => void
  toggle: () => void
}

const ThemeCtx = createContext<ThemeContextValue>({
  theme: 'dark',
  resolved: 'dark',
  setTheme: () => {},
  toggle: () => {},
})

function getResolved(theme: Theme): 'dark' | 'light' {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return theme
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    const stored = localStorage.getItem('tp-theme') as Theme | null
    return stored ?? 'dark'
  })
  const [resolved, setResolved] = useState<'dark' | 'light'>(() => getResolved(theme))

  useEffect(() => {
    const r = getResolved(theme)
    setResolved(r)
    const root = document.documentElement
    if (r === 'light') root.classList.add('light')
    else root.classList.remove('light')
    localStorage.setItem('tp-theme', theme)
  }, [theme])

  // Apply stored accent on mount (CSS custom property used by FocusRing,
  // gradient buttons, etc. via `var(--accent)`)
  useEffect(() => {
    const accent = localStorage.getItem('tp-accent')
    if (accent) document.documentElement.style.setProperty('--accent', accent)
  }, [])

  // Listen for system preference changes
  useEffect(() => {
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => setResolved(mq.matches ? 'dark' : 'light')
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [theme])

  const setTheme = (t: Theme) => setThemeState(t)
  const toggle = () => setThemeState(p => p === 'dark' ? 'light' : 'dark')

  return (
    <ThemeCtx.Provider value={{ theme, resolved, setTheme, toggle }}>
      {children}
    </ThemeCtx.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeCtx)
}
