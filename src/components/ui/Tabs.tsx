import { createContext, useContext, useState, type ReactNode, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'

interface TabsContextValue {
  active: string
  setActive: (v: string) => void
}
const TabsCtx = createContext<TabsContextValue>({ active: '', setActive: () => {} })

interface TabsProps {
  defaultValue: string
  value?: string
  onChange?: (v: string) => void
  children: ReactNode
  className?: string
}

export function Tabs({ defaultValue, value, onChange, children, className = '' }: TabsProps) {
  const [internal, setInternal] = useState(defaultValue)
  const active = value ?? internal
  const setActive = (v: string) => {
    setInternal(v)
    onChange?.(v)
  }
  return (
    <TabsCtx.Provider value={{ active, setActive }}>
      <div className={className}>{children}</div>
    </TabsCtx.Provider>
  )
}

/* ─── TabList ────────────────────────────────────────────────────────────── */
interface TabListProps {
  children: ReactNode
  className?: string
  variant?: 'default' | 'pills' | 'underline'
}

export function TabList({ children, className = '', variant = 'default' }: TabListProps) {
  const base: Record<string, string> = {
    default: 'inline-flex items-center gap-0.5 rounded-xl glass p-1',
    pills:   'flex items-center gap-2',
    underline: 'flex items-center gap-1 border-b border-[var(--border-subtle)]',
  }
  return <div role="tablist" className={`${base[variant]} ${className}`}>{children}</div>
}

/* ─── TabTrigger ─────────────────────────────────────────────────────────── */
interface TabTriggerProps {
  value: string
  children: ReactNode
  className?: string
  icon?: ReactNode
  variant?: 'default' | 'pills' | 'underline'
}

export function TabTrigger({ value, children, className = '', icon, variant = 'default' }: TabTriggerProps) {
  const { active, setActive } = useContext(TabsCtx)
  const isActive = active === value
  const ref = useRef<HTMLButtonElement>(null)

  const ACTIVE: Record<string, string> = {
    default:   'bg-[var(--bg-elev-3)] text-[var(--text-primary)] shadow-sm',
    pills:     'bg-[oklch(0.65_0.24_252/0.15)] text-[oklch(0.82_0.16_200)] border border-[oklch(0.65_0.24_252/0.3)]',
    underline: 'text-[oklch(0.82_0.16_200)] border-b-2 border-[oklch(0.65_0.24_252)] -mb-px',
  }
  const INACTIVE: Record<string, string> = {
    default:   'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]',
    pills:     'text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-lg',
    underline: 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-b-2 border-transparent -mb-px',
  }

  return (
    <button
      ref={ref}
      role="tab"
      aria-selected={isActive}
      onClick={() => setActive(value)}
      className={[
        'relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-all duration-200 select-none',
        variant === 'default' ? 'rounded-lg' : '',
        variant === 'pills' ? 'rounded-lg' : '',
        isActive ? ACTIVE[variant] : INACTIVE[variant],
        className,
      ].join(' ')}
    >
      {icon && <span className="[&_svg]:h-3.5 [&_svg]:w-3.5">{icon}</span>}
      {children}
    </button>
  )
}

/* ─── TabContent ─────────────────────────────────────────────────────────── */
interface TabContentProps {
  value: string
  children: ReactNode
  className?: string
}

export function TabContent({ value, children, className = '' }: TabContentProps) {
  const { active } = useContext(TabsCtx)
  if (active !== value) return null
  return (
    <motion.div
      key={value}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      role="tabpanel"
      className={className}
    >
      {children}
    </motion.div>
  )
}
