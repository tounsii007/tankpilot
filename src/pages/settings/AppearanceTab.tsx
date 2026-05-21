/* Appearance tab — theme picker (dark/light/system) wired to ThemeContext
 * plus an accent-color swatch row persisted to localStorage. */
import { useState } from 'react'
import { Check, Sun, Moon, Monitor } from 'lucide-react'
import {
  Card, CardTitle, CardContent, useToast,
} from '../../components/ui'
import { useT } from '../../i18n/LocaleContext'
import { useTheme } from '../../contexts/ThemeContext'

export function AppearanceTab() {
  const t = useT()
  const toast = useToast()
  const { theme, setTheme } = useTheme()

  const themeOptions: { value: 'dark' | 'light' | 'system'; label: string; icon: typeof Sun; preview: string }[] = [
    { value: 'dark',   label: t('settings.theme.dark'),   icon: Moon,    preview: 'linear-gradient(135deg, oklch(0.13 0.027 254), oklch(0.09 0.025 254))' },
    { value: 'light',  label: t('settings.theme.light'),  icon: Sun,     preview: 'linear-gradient(135deg, oklch(0.97 0.005 250), oklch(1 0 0))' },
    { value: 'system', label: t('settings.theme.system'), icon: Monitor, preview: 'linear-gradient(135deg, oklch(0.34 0.030 250), oklch(0.92 0.008 250))' },
  ]

  const accents: { color: string; label: string }[] = [
    { color: 'oklch(0.65 0.24 252)', label: t('settings.accent.indigo') },
    { color: 'oklch(0.82 0.16 200)', label: t('settings.accent.cyan') },
    { color: 'oklch(0.68 0.27 340)', label: t('settings.accent.violet') },
    { color: 'oklch(0.74 0.18 155)', label: t('settings.accent.green') },
    { color: 'oklch(0.82 0.17 80)',  label: t('settings.accent.amber') },
  ]

  const [accent, setAccent] = useState<string>(() => localStorage.getItem('tp-accent') ?? accents[0].color)

  const applyAccent = (c: string, label: string) => {
    setAccent(c)
    localStorage.setItem('tp-accent', c)
    document.documentElement.style.setProperty('--accent', c)
    toast.success(t('settings.toastAccent'), label)
  }

  return (
    <div className="flex flex-col gap-5">
      <Card padding="md">
        <CardTitle>{t('settings.colorScheme')}</CardTitle>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {themeOptions.map(opt => {
              const active = theme === opt.value
              const Icon = opt.icon
              return (
                <button
                  key={opt.value}
                  onClick={() => { setTheme(opt.value); toast.success(t('settings.toastThemeChanged'), opt.label) }}
                  className={`group relative overflow-hidden rounded-2xl border transition-all duration-200 ${
                    active
                      ? 'border-[oklch(0.65_0.24_252/0.6)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)]'
                      : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="relative h-16 w-full" style={{ background: opt.preview }}>
                    <Icon className={`absolute inset-0 m-auto h-5 w-5 ${opt.value === 'light' ? 'text-slate-700' : 'text-white/80'}`} />
                  </div>
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">{opt.label}</span>
                    {active && <Check className="h-3 w-3 text-[oklch(0.74_0.18_155)]" />}
                  </div>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card padding="md">
        <CardTitle>{t('settings.accent')}</CardTitle>
        <CardContent>
          <div className="flex flex-wrap items-center gap-3">
            {accents.map(({ color, label }) => {
              const active = accent === color
              return (
                <button
                  key={label}
                  title={label}
                  onClick={() => applyAccent(color, label)}
                  aria-label={label}
                  className={`group relative h-9 w-9 rounded-full border-2 transition-all duration-200 hover:scale-110 ${
                    active ? 'border-white ring-2 ring-offset-2 ring-offset-[var(--bg-base)] ring-[var(--border-strong)]' : 'border-transparent'
                  }`}
                  style={{ background: color }}
                >
                  {active && <Check className="absolute inset-0 m-auto h-4 w-4 text-white drop-shadow" />}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
