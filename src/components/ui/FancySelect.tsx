import { useState, useRef, useEffect, useLayoutEffect, useCallback, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Check } from 'lucide-react'

export interface FancyOption<V extends string = string> {
  value: V
  label: string
  /** Optional small line below the label inside the dropdown. */
  subLabel?: string
  /** Optional leading visual (flag, icon, currency symbol, …). */
  icon?: ReactNode
}

interface FancySelectProps<V extends string> {
  value: V
  onChange: (v: V) => void
  options: FancyOption<V>[]
  label?: string
  /** Show small note below the input. */
  hint?: string
  /** Error message — overrides hint. */
  error?: string
  /** Optional placeholder text when no value matches. */
  placeholder?: string
  disabled?: boolean
  /** Force a fixed dropdown width (default = matches trigger). */
  dropdownMinWidth?: number
  /** Render the value icon inside the trigger button. Default: true. */
  showTriggerIcon?: boolean
  className?: string
  /** Optional aria-label for the trigger. */
  ariaLabel?: string
}

/**
 * Custom styled select with portal-based dropdown.
 * - Escapes parent `overflow:hidden` (unlike absolutely-positioned dropdowns).
 * - Closes on outside click, Escape, scroll, resize.
 * - Keyboard nav: ArrowUp/Down, Home/End, Enter, Space, Escape.
 */
export function FancySelect<V extends string>({
  value, onChange, options, label, hint, error, placeholder = '—',
  disabled = false, dropdownMinWidth, showTriggerIcon = true, className = '', ariaLabel,
}: FancySelectProps<V>) {
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState<number>(-1)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const current = options.find(o => o.value === value)

  /* Position + reposition on scroll/resize ─────────────────────────────── */
  const recompute = useCallback(() => {
    if (triggerRef.current) setRect(triggerRef.current.getBoundingClientRect())
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    recompute()
    window.addEventListener('resize', recompute)
    window.addEventListener('scroll', recompute, true)
    return () => {
      window.removeEventListener('resize', recompute)
      window.removeEventListener('scroll', recompute, true)
    }
  }, [open, recompute])

  /* Outside click ───────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target)) return
      if (listRef.current?.contains(target))    return
      setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  /* Keyboard nav ────────────────────────────────────────────────────────── */
  const openAndFocus = () => {
    setOpen(true)
    setHighlight(Math.max(0, options.findIndex(o => o.value === value)))
  }

  const onTriggerKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      openAndFocus()
    } else if (e.key === 'Escape') {
      setOpen(false)
    } else if (open && e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlight(h => Math.min(options.length - 1, h + 1))
    } else if (open && e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight(h => Math.max(0, h - 1))
    } else if (open && e.key === 'Home') {
      e.preventDefault()
      setHighlight(0)
    } else if (open && e.key === 'End') {
      e.preventDefault()
      setHighlight(options.length - 1)
    } else if (open && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      if (highlight >= 0) {
        onChange(options[highlight].value)
        setOpen(false)
      }
    }
  }

  /* Close on Escape from anywhere while open ───────────────────────────── */
  useEffect(() => {
    if (!open) return
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [open])

  /* Render ──────────────────────────────────────────────────────────────── */
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label className="text-xs font-medium text-[var(--text-secondary)]">{label}</label>
      )}

      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel ?? label}
        disabled={disabled}
        onClick={() => !disabled && setOpen(v => !v)}
        onKeyDown={onTriggerKey}
        className={[
          'group flex h-10 w-full items-center gap-3 rounded-xl border bg-transparent px-3.5 text-sm transition-all duration-200 outline-none',
          disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer',
          open
            ? 'border-[oklch(0.65_0.24_252/0.6)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)] glass'
            : error
              ? 'border-[oklch(0.65_0.24_25/0.5)] glass'
              : 'border-[var(--border-default)] glass hover:border-[var(--border-strong)]',
        ].join(' ')}
      >
        {showTriggerIcon && current?.icon && (
          <span className="shrink-0">{current.icon}</span>
        )}
        <span className={`flex-1 text-left font-medium ${current ? 'text-[var(--text-primary)]' : 'text-[var(--text-disabled)]'}`}>
          {current?.label ?? placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-disabled)] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {(hint || error) && (
        <p className={`text-xs ${error ? 'text-[oklch(0.65_0.24_25)]' : 'text-[var(--text-disabled)]'}`}>
          {error ?? hint}
        </p>
      )}

      {/* Portal dropdown — escapes parent overflow:hidden */}
      {createPortal(
        <AnimatePresence>
          {open && rect && (
            <motion.ul
              ref={listRef}
              role="listbox"
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'fixed',
                top: rect.bottom + 8,
                left: rect.left,
                width: Math.max(rect.width, dropdownMinWidth ?? 0),
                zIndex: 9999,
              }}
              className="overflow-hidden rounded-xl glass-strong shadow-[0_24px_64px_-12px_oklch(0_0_0/0.5)] max-h-[60vh] overflow-y-auto"
            >
              {options.map((opt, i) => {
                const active = opt.value === value
                const highlighted = i === highlight
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setHighlight(i)}
                      onClick={() => { onChange(opt.value); setOpen(false) }}
                      className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-sm text-left transition-colors ${
                        active
                          ? 'bg-[oklch(0.65_0.24_252/0.18)] text-[var(--text-primary)]'
                          : highlighted
                            ? 'bg-[var(--border-subtle)] text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium leading-tight truncate">{opt.label}</p>
                        {opt.subLabel && (
                          <p className="text-[10px] text-[var(--text-tertiary)] leading-tight truncate">{opt.subLabel}</p>
                        )}
                      </div>
                      {active && (
                        <Check className="h-4 w-4 shrink-0 text-[oklch(0.82_0.16_200)]" />
                      )}
                    </button>
                  </li>
                )
              })}
            </motion.ul>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}
