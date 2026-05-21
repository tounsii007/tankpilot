// Top progress indicator for the checkout flow. Also owns the shared
// `Step` union so both the orchestrator and child steps can reference it.
import { Check } from 'lucide-react'

export type Step = 'billing' | 'payment' | 'review' | 'success'

const STEPS: { id: Step; label: string }[] = [
  { id: 'billing', label: 'Adresse' },
  { id: 'payment', label: 'Bezahlung' },
  { id: 'review',  label: 'Überprüfung' },
]

export function StepIndicator({ step }: { step: Step }) {
  const idx = STEPS.findIndex(s => s.id === step)
  return (
    <div className="flex items-center gap-2">
      {STEPS.map((s, i) => {
        const done = i < idx
        const active = i === idx
        return (
          <div key={s.id} className="flex items-center gap-2 flex-1">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${
                done   ? 'bg-[oklch(0.74_0.18_155)] text-white' :
                active ? 'bg-gradient-to-br from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] text-white shadow-[0_0_16px_oklch(0.65_0.24_252/0.4)]' :
                          'bg-[var(--bg-elev-3)] text-[var(--text-disabled)]'
              }`}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </div>
            <span className={`text-xs font-medium ${active ? 'text-[var(--text-primary)]' : 'text-[var(--text-tertiary)]'}`}>
              {s.label}
            </span>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-px ${done ? 'bg-[oklch(0.74_0.18_155)]' : 'bg-[var(--border-subtle)]'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}
