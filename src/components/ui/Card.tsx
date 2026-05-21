import { type ReactNode } from 'react'
import { motion } from 'framer-motion'

interface CardProps {
  children: ReactNode
  className?: string
  hover?: boolean
  glow?: string
  padding?: 'none' | 'sm' | 'md' | 'lg'
  as?: 'div' | 'article' | 'section'
}

const PAD: Record<string, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5 md:p-6',
  lg: 'p-6 md:p-8',
}

export function Card({
  children,
  className = '',
  hover = false,
  glow,
  padding = 'md',
  as: Tag = 'div',
}: CardProps) {
  return (
    <motion.div
      whileHover={hover ? { y: -2, scale: 1.01 } : {}}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
    >
      <Tag
        className={[
          'relative overflow-hidden rounded-2xl glass',
          hover ? 'cursor-pointer transition-all duration-300 hover:border-[var(--border-strong)]' : '',
          PAD[padding],
          className,
        ].join(' ')}
      >
        {glow && (
          <div
            className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 rounded-2xl group-hover:opacity-100"
            style={{ background: `radial-gradient(circle at 50% 0%, ${glow}, transparent 70%)` }}
          />
        )}
        {children}
      </Tag>
    </motion.div>
  )
}

/* ─── Sub-components ─────────────────────────────────────────────────────── */

export function CardHeader({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex items-start justify-between gap-4 ${className}`}>
      {children}
    </div>
  )
}

export function CardTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <h3 className={`text-base font-semibold text-[var(--text-primary)] ${className}`}>
      {children}
    </h3>
  )
}

export function CardDescription({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`mt-1 text-sm leading-relaxed text-[var(--text-tertiary)] ${className}`}>
      {children}
    </p>
  )
}

export function CardContent({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mt-4 ${className}`}>{children}</div>
}

export function CardFooter({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 ${className}`}>
      {children}
    </div>
  )
}
