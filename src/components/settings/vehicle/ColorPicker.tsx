// Color picker — row of color swatch buttons used in the vehicle edit modal.
// Exports COLORS so the parent can use the first entry as a default.

import { Palette } from 'lucide-react'

export const COLORS = ['#1f2937', '#dc2626', '#2563eb', '#16a34a', '#ca8a04', '#7c3aed', '#db2777', '#ea580c']

interface ColorPickerProps {
  value: string
  onChange: (color: string) => void
}

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div>
      <p className="text-xs font-medium text-[var(--text-secondary)] mb-2 flex items-center gap-1.5"><Palette className="h-3 w-3" /> Farbe</p>
      <div className="flex flex-wrap gap-2">
        {COLORS.map(c => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={`relative h-7 w-7 rounded-full border-2 transition-all hover:scale-110 ${
              value === c ? 'border-white ring-2 ring-offset-2 ring-offset-[var(--bg-elev-2)] ring-[var(--border-strong)]' : 'border-transparent'
            }`}
            style={{ background: c }}
            aria-label={`Farbe ${c}`}
          />
        ))}
      </div>
    </div>
  )
}
