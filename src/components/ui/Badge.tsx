import { type ReactNode } from 'react'

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'brand'
type BadgeSize = 'sm' | 'md'

interface BadgeProps {
  children: ReactNode
  variant?: BadgeVariant
  size?: BadgeSize
  dot?: boolean
  className?: string
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  default: 'bg-[var(--border-subtle)] text-[var(--text-secondary)] border-[var(--border-default)]',
  success: 'bg-[oklch(0.74_0.18_155/0.15)] text-[oklch(0.74_0.18_155)] border-[oklch(0.74_0.18_155/0.25)]',
  warning: 'bg-[oklch(0.82_0.17_80/0.15)] text-[oklch(0.82_0.17_80)] border-[oklch(0.82_0.17_80/0.25)]',
  danger:  'bg-[oklch(0.65_0.24_25/0.12)] text-[oklch(0.65_0.24_25)] border-[oklch(0.65_0.24_25/0.25)]',
  info:    'bg-[oklch(0.70_0.18_230/0.15)] text-[oklch(0.70_0.18_230)] border-[oklch(0.70_0.18_230/0.25)]',
  brand:   'bg-[oklch(0.65_0.24_252/0.15)] text-[oklch(0.82_0.16_200)] border-[oklch(0.65_0.24_252/0.25)]',
}

const DOT_COLORS: Record<BadgeVariant, string> = {
  default: 'bg-[var(--text-disabled)]',
  success: 'bg-[oklch(0.74_0.18_155)]',
  warning: 'bg-[oklch(0.82_0.17_80)]',
  danger:  'bg-[oklch(0.65_0.24_25)]',
  info:    'bg-[oklch(0.70_0.18_230)]',
  brand:   'bg-[oklch(0.65_0.24_252)]',
}

const SIZE_STYLES: Record<BadgeSize, string> = {
  sm: 'h-5 gap-1 rounded px-1.5 text-[10px]',
  md: 'h-6 gap-1.5 rounded-md px-2 text-xs',
}

export function Badge({
  children,
  variant = 'default',
  size = 'md',
  dot = false,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center border font-medium',
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className,
      ].join(' ')}
    >
      {dot && (
        <span className={`shrink-0 rounded-full ${DOT_COLORS[variant]} ${size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2'}`} />
      )}
      {children}
    </span>
  )
}
