import { useState, useRef, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { FlagIcon } from './FlagIcon'
import { useLocale, type Locale } from '../../i18n/LocaleContext'

const OPTIONS: { value: Locale; native: string }[] = [
  { value: 'de', native: 'Deutsch' },
  { value: 'en', native: 'English' },
  { value: 'fr', native: 'Français' },
]

export function NavbarLanguageSwitcher() {
  const { locale, setLocale } = useLocale()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Sprache wählen"
        className={`flex h-9 items-center gap-1.5 rounded-lg border px-2 transition-all duration-200 ${
          open
            ? 'border-[oklch(0.65_0.24_252/0.5)] bg-[oklch(0.65_0.24_252/0.08)]'
            : 'border-[var(--border-default)] hover:border-[var(--border-strong)] hover:bg-[var(--border-subtle)]'
        }`}
      >
        <FlagIcon locale={locale} size={18} />
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">{locale}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 z-50 mt-2 w-44 overflow-hidden rounded-xl glass-strong shadow-[0_24px_64px_-12px_oklch(0_0_0/0.4)]"
          >
            {OPTIONS.map(opt => {
              const active = opt.value === locale
              return (
                <li key={opt.value}>
                  <button
                    role="option"
                    aria-selected={active}
                    onClick={() => { setLocale(opt.value); setOpen(false) }}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-sm transition-colors ${
                      active
                        ? 'bg-[oklch(0.65_0.24_252/0.12)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <FlagIcon locale={opt.value} size={20} />
                    <span className="flex-1 text-left font-medium">{opt.native}</span>
                    {active && <Check className="h-3.5 w-3.5 text-[oklch(0.82_0.16_200)]" />}
                  </button>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
