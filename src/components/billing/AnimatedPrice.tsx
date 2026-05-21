import { useEffect, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

interface AnimatedPriceProps {
  /** The numeric value to display. */
  value: number
  /** Decimal places shown. Defaults to 2. */
  decimals?: number
  /** Currency code for formatting (uses Intl.NumberFormat). */
  currency?: string
  /** BCP-47 locale used to format. */
  locale?: string
  /** Show only the number, no currency symbol. */
  numericOnly?: boolean
  /** CSS for the integer part (large). */
  className?: string
  /** Optional duration override (ms). */
  durationMs?: number
}

/**
 * Smoothly animates a numeric price when `value` changes.
 * Uses a spring on the underlying motion value, then formats per locale.
 */
export function AnimatedPrice({
  value,
  decimals = 2,
  currency = 'EUR',
  locale = 'de-DE',
  numericOnly = false,
  className = '',
  durationMs,
}: AnimatedPriceProps) {
  const mv = useMotionValue(value)
  const spring = useSpring(mv, {
    stiffness: durationMs ? 1000 / durationMs * 100 : 220,
    damping: 30,
    mass: 0.8,
  })
  const display = useTransform(spring, (v) => {
    if (numericOnly) return v.toFixed(decimals).replace('.', ',')
    return new Intl.NumberFormat(locale, {
      style: 'currency', currency,
      minimumFractionDigits: decimals, maximumFractionDigits: decimals,
    }).format(v)
  })

  useEffect(() => { mv.set(value) }, [value, mv])

  return <motion.span className={`tabular-nums ${className}`}>{display}</motion.span>
}

/**
 * Renders a price with an optional was-now layout and savings badge.
 * Example: 4.99 € (small strikethrough) → 3.99 € (large highlighted)
 */
interface ComparePriceProps {
  fromCents: number
  toCents:   number
  /** Suffix like "/ Monat". */
  suffix?:   string
  /** Locale for formatting. */
  locale?:   string
  currency?: string
  /** Show the savings percentage as a small chip. */
  showBadge?: boolean
}

export function ComparePrice({
  fromCents, toCents, suffix, locale = 'de-DE', currency = 'EUR', showBadge = true,
}: ComparePriceProps) {
  const from = fromCents / 100
  const to   = toCents / 100
  const savingsPct = fromCents > 0 ? Math.round((1 - toCents / fromCents) * 100) : 0
  const hasDiscount = toCents < fromCents && fromCents > 0

  return (
    <span className="inline-flex items-baseline gap-2">
      {hasDiscount && (
        <motion.span
          key={`from-${fromCents}`}
          initial={{ opacity: 0, x: -4 }}
          animate={{ opacity: 0.55, x: 0 }}
          className="text-base font-medium text-[var(--text-tertiary)] line-through tabular-nums"
        >
          {new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: 2 }).format(from)}
        </motion.span>
      )}
      <span className="text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
        <AnimatedPrice value={to} currency={currency} locale={locale} />
      </span>
      {suffix && <span className="text-sm text-[var(--text-tertiary)]">{suffix}</span>}
      {hasDiscount && showBadge && savingsPct > 0 && (
        <motion.span
          key={`badge-${savingsPct}`}
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          className="rounded-md bg-[oklch(0.74_0.18_155/0.15)] px-1.5 py-0.5 text-[10px] font-bold text-[oklch(0.74_0.18_155)] uppercase tracking-wider"
        >
          −{savingsPct}%
        </motion.span>
      )}
    </span>
  )
}
