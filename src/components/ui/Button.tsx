import { type ComponentPropsWithoutRef, type ReactNode, forwardRef } from 'react'
import { motion, type HTMLMotionProps } from 'framer-motion'
import { Loader2 } from 'lucide-react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline'
type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  iconRight?: ReactNode
  fullWidth?: boolean
}

const VARIANT_STYLES: Record<Variant, string> = {
  primary:
    'relative overflow-hidden bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] text-white shadow-[0_0_24px_oklch(0.65_0.24_252/0.4)] hover:shadow-[0_0_36px_oklch(0.65_0.24_252/0.55)] hover:scale-[1.03] active:scale-[0.97]',
  secondary:
    'glass border border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--border-subtle)]',
  ghost:
    'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]',
  danger:
    'bg-[oklch(0.65_0.24_25/0.15)] border border-[oklch(0.65_0.24_25/0.3)] text-[oklch(0.65_0.24_25)] hover:bg-[oklch(0.65_0.24_25/0.22)] hover:border-[oklch(0.65_0.24_25/0.5)]',
  success:
    'bg-[oklch(0.74_0.18_155/0.15)] border border-[oklch(0.74_0.18_155/0.3)] text-[oklch(0.74_0.18_155)] hover:bg-[oklch(0.74_0.18_155/0.22)]',
  outline:
    'border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[oklch(0.65_0.24_252/0.5)] hover:text-[oklch(0.82_0.16_200)]',
}

const SIZE_STYLES: Record<Size, string> = {
  xs: 'h-6 gap-1 rounded-md px-2.5 text-xs',
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-xs',
  md: 'h-9 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-10 gap-2 rounded-xl px-5 text-sm',
  xl: 'h-12 gap-2.5 rounded-2xl px-7 text-base',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      icon,
      iconRight,
      fullWidth = false,
      disabled,
      children,
      className = '',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading

    return (
      <motion.button
        ref={ref as React.Ref<HTMLButtonElement>}
        whileHover={isDisabled ? {} : { scale: variant === 'primary' ? 1.03 : 1.01 }}
        whileTap={isDisabled ? {} : { scale: 0.97 }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        disabled={isDisabled}
        className={[
          'inline-flex items-center justify-center font-medium transition-all duration-200 select-none cursor-pointer',
          'disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none',
          VARIANT_STYLES[variant],
          SIZE_STYLES[size],
          fullWidth ? 'w-full' : '',
          className,
        ].join(' ')}
        {...(props as HTMLMotionProps<'button'>)}
      >
        {/* Shimmer for primary */}
        {variant === 'primary' && !isDisabled && (
          <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
        )}

        {loading ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : icon ? (
          <span className="shrink-0 [&_svg]:h-3.5 [&_svg]:w-3.5">{icon}</span>
        ) : null}

        {children && <span>{children}</span>}

        {iconRight && !loading && (
          <span className="shrink-0 [&_svg]:h-3.5 [&_svg]:w-3.5">{iconRight}</span>
        )}
      </motion.button>
    )
  }
)
Button.displayName = 'Button'
