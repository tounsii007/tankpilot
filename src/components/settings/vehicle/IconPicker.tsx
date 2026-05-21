// Icon picker — grid of emoji buttons used in the vehicle edit modal.
// Pure presentational sub-component; selection state lives in the parent.

const ICONS = ['🚗', '🚙', '🛻', '🏎️', '🚐', '🛵', '⚡']

interface IconPickerProps {
  value: string
  onChange: (icon: string) => void
}

export function IconPicker({ value, onChange }: IconPickerProps) {
  return (
    <div>
      <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">Symbol</p>
      <div className="grid grid-cols-7 gap-1 sm:grid-cols-4">
        {ICONS.map(icon => (
          <button
            key={icon}
            type="button"
            onClick={() => onChange(icon)}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition-all ${
              value === icon
                ? 'border-[oklch(0.65_0.24_252/0.5)] bg-[oklch(0.65_0.24_252/0.1)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)]'
                : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
            }`}
            aria-label={`Symbol ${icon}`}
          >
            {icon}
          </button>
        ))}
      </div>
    </div>
  )
}
