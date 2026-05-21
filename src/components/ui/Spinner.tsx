import { motion } from 'framer-motion'

type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const SIZE_PX: Record<SpinnerSize, number> = {
  xs: 12, sm: 16, md: 24, lg: 36, xl: 48,
}

const STROKE: Record<SpinnerSize, number> = {
  xs: 2, sm: 2, md: 2.5, lg: 3, xl: 3.5,
}

interface SpinnerProps {
  size?: SpinnerSize
  color?: string
  label?: string
}

export function Spinner({ size = 'md', color = 'oklch(0.82_0.16_200)', label = 'Wird geladen…' }: SpinnerProps) {
  const px = SIZE_PX[size]
  const stroke = STROKE[size]
  const r = (px - stroke) / 2
  const circ = 2 * Math.PI * r

  return (
    <svg
      width={px}
      height={px}
      viewBox={`0 0 ${px} ${px}`}
      fill="none"
      role="status"
      aria-label={label}
      className="shrink-0"
    >
      {/* Track */}
      <circle
        cx={px / 2}
        cy={px / 2}
        r={r}
        stroke="currentColor"
        strokeWidth={stroke}
        className="text-[var(--border-default)]"
      />
      {/* Animated arc */}
      <motion.circle
        cx={px / 2}
        cy={px / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        initial={{ strokeDashoffset: circ * 0.85, rotate: -90 }}
        animate={{ rotate: 270 }}
        style={{ transformOrigin: '50% 50%', strokeDashoffset: circ * 0.25 }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
      />
    </svg>
  )
}

/* ─── Full-page loading overlay ──────────────────────────────────────────── */
export function LoadingOverlay({ label = 'Wird geladen…' }: { label?: string }) {
  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-[var(--bg-base)/0.8] backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4">
        <Spinner size="xl" />
        <p className="text-sm text-[var(--text-tertiary)]">{label}</p>
      </div>
    </div>
  )
}

/* ─── Skeleton loader ─────────────────────────────────────────────────────── */
interface SkeletonProps {
  className?: string
  rounded?: string
}

export function Skeleton({ className = '', rounded = 'rounded-lg' }: SkeletonProps) {
  return (
    <div
      className={`relative overflow-hidden bg-[var(--bg-elev-2)] ${rounded} ${className}`}
    >
      <div className="absolute inset-0 animate-shimmer" />
    </div>
  )
}
