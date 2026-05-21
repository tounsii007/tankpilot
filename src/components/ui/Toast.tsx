import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react'

type ToastVariant = 'success' | 'error' | 'info' | 'warning'

interface ToastItem {
  id: string
  variant: ToastVariant
  title: string
  description?: string
  duration?: number
}

interface ToastContextValue {
  toast: (opts: Omit<ToastItem, 'id'>) => void
  success: (title: string, description?: string) => void
  error: (title: string, description?: string) => void
  info: (title: string, description?: string) => void
  warning: (title: string, description?: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const ICONS: Record<ToastVariant, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  warning: AlertTriangle,
}

const COLORS: Record<ToastVariant, { icon: string; border: string; bg: string }> = {
  success: { icon: 'oklch(0.74_0.18_155)', border: 'oklch(0.74_0.18_155/0.25)', bg: 'oklch(0.74_0.18_155/0.08)' },
  error:   { icon: 'oklch(0.65_0.24_25)',  border: 'oklch(0.65_0.24_25/0.25)',  bg: 'oklch(0.65_0.24_25/0.08)' },
  info:    { icon: 'oklch(0.70_0.18_230)', border: 'oklch(0.70_0.18_230/0.25)', bg: 'oklch(0.70_0.18_230/0.08)' },
  warning: { icon: 'oklch(0.82_0.17_80)',  border: 'oklch(0.82_0.17_80/0.25)',  bg: 'oklch(0.82_0.17_80/0.08)' },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  const toast = useCallback((opts: Omit<ToastItem, 'id'>) => {
    const id = Math.random().toString(36).slice(2)
    setToasts(prev => [...prev.slice(-4), { ...opts, id }])
    setTimeout(() => dismiss(id), opts.duration ?? 4500)
  }, [dismiss])

  const ctx: ToastContextValue = {
    toast,
    success: (title, description) => toast({ variant: 'success', title, description }),
    error:   (title, description) => toast({ variant: 'error',   title, description }),
    info:    (title, description) => toast({ variant: 'info',    title, description }),
    warning: (title, description) => toast({ variant: 'warning', title, description }),
  }

  return (
    <ToastContext.Provider value={ctx}>
      {children}
      {createPortal(
        <div
          role="region"
          aria-label="Benachrichtigungen"
          className="fixed bottom-5 right-5 z-[300] flex flex-col gap-2.5 items-end"
        >
          <AnimatePresence initial={false}>
            {toasts.map(t => {
              const Icon = ICONS[t.variant]
              const c = COLORS[t.variant]
              return (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, x: 48, scale: 0.9 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 48, scale: 0.9 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="flex w-80 max-w-[92vw] items-start gap-3 glass-strong rounded-2xl px-4 py-3.5 shadow-[0_8px_32px_-8px_oklch(0_0_0/0.35)]"
                  style={{ borderColor: c.border, background: c.bg }}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: c.icon }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">{t.title}</p>
                    {t.description && (
                      <p className="mt-0.5 text-xs text-[var(--text-tertiary)] leading-relaxed">{t.description}</p>
                    )}
                  </div>
                  <button
                    onClick={() => dismiss(t.id)}
                    className="mt-0.5 shrink-0 rounded text-[var(--text-disabled)] hover:text-[var(--text-primary)] transition-colors"
                    aria-label="Schließen"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
