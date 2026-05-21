import { useState, useRef, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Check } from 'lucide-react'
import { FlagIcon } from './FlagIcon'
import type { Locale } from '../../i18n/LocaleContext'

interface LanguageOption {
  value: Locale
  label: string
  native: string
}

interface LanguageSelectProps {
  value: Locale
  onChange: (v: Locale) => void
  options: LanguageOption[]
  label?: string
}

export function LanguageSelect({ value, onChange, options, label }: LanguageSelectProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const current = options.find(o => o.value === value)!

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    if (open) document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [open])

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-xs font-medium text-[var(--text-secondary)]">{label}</label>
      )}

      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={`group flex h-10 w-full items-center gap-3 rounded-xl border bg-transparent px-3.5 text-sm transition-all duration-200 outline-none ${
            open
              ? 'border-[oklch(0.65_0.24_252/0.6)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)] glass'
              : 'border-[var(--border-default)] glass hover:border-[var(--border-strong)]'
          }`}
        >
          <FlagIcon locale={current.value} size={20} />
          <span className="flex-1 text-left text-[var(--text-primary)] font-medium">
            {current.native}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-disabled)] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>

        <AnimatePresence>
          {open && (
            <motion.ul
              role="listbox"
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl glass-strong shadow-[0_24px_64px_-12px_oklch(0_0_0/0.4)]"
            >
              {options.map(opt => {
                const active = opt.value === value
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => { onChange(opt.value); setOpen(false) }}
                      className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-sm text-left transition-colors ${
                        active
                          ? 'bg-[oklch(0.65_0.24_252/0.12)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <FlagIcon locale={opt.value} size={20} />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium leading-tight">{opt.native}</p>
                        <p className="text-[10px] text-[var(--text-tertiary)] leading-tight">{opt.label}</p>
                      </div>
                      {active && (
                        <Check className="h-4 w-4 text-[oklch(0.82_0.16_200)]" />
                      )}
                    </button>
                  </li>
                )
              })}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
