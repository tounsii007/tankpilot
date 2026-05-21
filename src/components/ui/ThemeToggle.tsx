import { motion, AnimatePresence } from 'framer-motion'
import { Sun, Moon, Monitor } from 'lucide-react'
import { useTheme } from '../../contexts/ThemeContext'

type Mode = 'icon' | 'pill'

interface ThemeToggleProps {
  mode?: Mode
  className?: string
}

export function ThemeToggle({ mode = 'icon', className = '' }: ThemeToggleProps) {
  const { theme, resolved, setTheme, toggle } = useTheme()

  if (mode === 'icon') {
    return (
      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        onClick={toggle}
        aria-label={resolved === 'dark' ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren'}
        className={`relative flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)] transition-colors ${className}`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {resolved === 'dark' ? (
            <motion.span
              key="moon"
              initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="absolute"
            >
              <Moon className="h-4 w-4" />
            </motion.span>
          ) : (
            <motion.span
              key="sun"
              initial={{ rotate: 90, opacity: 0, scale: 0.5 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: -90, opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="absolute"
            >
              <Sun className="h-4 w-4" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    )
  }

  // Pill mode — 3-way: dark / system / light
  const OPTIONS = [
    { value: 'dark'   as const, icon: Moon,    label: 'Dunkel' },
    { value: 'system' as const, icon: Monitor, label: 'System' },
    { value: 'light'  as const, icon: Sun,     label: 'Hell' },
  ]

  return (
    <div className={`inline-flex items-center gap-0.5 rounded-xl glass p-1 ${className}`}>
      {OPTIONS.map(({ value, icon: Icon, label }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          aria-label={label}
          aria-pressed={theme === value}
          className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
            theme === value
              ? 'bg-[var(--bg-elev-3)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{label}</span>
          {theme === value && (
            <motion.div
              layoutId="theme-indicator"
              className="absolute inset-0 rounded-lg bg-[var(--bg-elev-3)]"
              style={{ zIndex: -1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}
        </button>
      ))}
    </div>
  )
}
