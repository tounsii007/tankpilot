import { motion } from 'framer-motion'

interface ToggleProps {
  checked: boolean
  onChange: (v: boolean) => void
  label?: string
  disabled?: boolean
  size?: 'sm' | 'md'
}

export function Toggle({ checked, onChange, label, disabled = false, size = 'md' }: ToggleProps) {
  const sm = size === 'sm'
  return (
    <label className={`inline-flex items-center gap-2.5 ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}>
      <button
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={[
          'relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.65_0.24_252)]',
          sm ? 'h-4 w-7' : 'h-5 w-9',
          checked
            ? 'bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] shadow-[0_0_12px_oklch(0.65_0.24_252/0.4)]'
            : 'bg-[var(--bg-elev-3)] border border-[var(--border-default)]',
        ].join(' ')}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 35 }}
          className={[
            'rounded-full bg-white shadow-sm',
            sm ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5',
            checked
              ? sm ? 'translate-x-[14px]' : 'translate-x-[18px]'
              : sm ? 'translate-x-[3px]' : 'translate-x-[3px]',
          ].join(' ')}
        />
      </button>
      {label && <span className="text-sm text-[var(--text-secondary)]">{label}</span>}
    </label>
  )
}
