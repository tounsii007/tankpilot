interface CurrencyIconProps {
  code: 'EUR' | 'CHF' | 'USD' | 'GBP'
  size?: number
  className?: string
}

const SYMBOLS: Record<CurrencyIconProps['code'], string> = {
  EUR: '€',
  CHF: 'Fr',
  USD: '$',
  GBP: '£',
}

const GRADIENTS: Record<CurrencyIconProps['code'], string> = {
  EUR: 'linear-gradient(135deg, oklch(0.62 0.22 250), oklch(0.55 0.24 280))',
  CHF: 'linear-gradient(135deg, oklch(0.65 0.24 25),  oklch(0.55 0.20 15))',
  USD: 'linear-gradient(135deg, oklch(0.65 0.18 145), oklch(0.55 0.16 160))',
  GBP: 'linear-gradient(135deg, oklch(0.68 0.27 340), oklch(0.55 0.24 320))',
}

/** Small circular currency badge — fits next to FancySelect options. */
export function CurrencyIcon({ code, size = 20, className = '' }: CurrencyIconProps) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-sm ring-1 ring-black/10 ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: code === 'CHF' ? size * 0.42 : size * 0.55,
        background: GRADIENTS[code],
        lineHeight: 1,
      }}
    >
      {SYMBOLS[code]}
    </span>
  )
}

interface UnitIconProps {
  unit: 'L' | 'gal'
  size?: number
}

const UNIT_LABELS: Record<UnitIconProps['unit'], string> = { L: 'L', gal: 'G' }
const UNIT_GRADIENTS: Record<UnitIconProps['unit'], string> = {
  L:   'linear-gradient(135deg, oklch(0.70 0.18 230), oklch(0.55 0.20 250))',
  gal: 'linear-gradient(135deg, oklch(0.74 0.18 155), oklch(0.65 0.20 170))',
}

/** Tiny rounded-square unit badge. */
export function UnitIcon({ unit, size = 20 }: UnitIconProps) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-md font-bold text-white shadow-sm ring-1 ring-black/10"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.55,
        background: UNIT_GRADIENTS[unit],
        lineHeight: 1,
      }}
    >
      {UNIT_LABELS[unit]}
    </span>
  )
}
