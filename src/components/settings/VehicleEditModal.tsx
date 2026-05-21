import { useState, useEffect } from 'react'
import { Car, Fuel, Calendar, Hash, Gauge, Palette } from 'lucide-react'
import { Modal, Input, Select, Button, Badge } from '../ui'
import { useT } from '../../i18n/LocaleContext'

export interface Vehicle {
  id: string
  icon: string
  name: string
  brand: string
  model: string
  year: number
  plate: string
  fuel: 'E10' | 'E5' | 'Super Plus' | 'Diesel' | 'Autogas' | 'Strom'
  tankSize: number     // litres
  avgConsumption: number // L/100km
  color: string
}

const ICONS = ['🚗', '🚙', '🛻', '🏎️', '🚐', '🛵', '⚡']
const FUELS: Vehicle['fuel'][] = ['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom']
const COLORS = ['#1f2937', '#dc2626', '#2563eb', '#16a34a', '#ca8a04', '#7c3aed', '#db2777', '#ea580c']

interface VehicleEditModalProps {
  open: boolean
  onClose: () => void
  onSave: (v: Vehicle) => void
  onDelete?: (id: string) => void
  vehicle?: Vehicle | null
}

const emptyVehicle = (): Vehicle => ({
  id:    `v_${Date.now()}`,
  icon:  '🚗',
  name:  '',
  brand: '',
  model: '',
  year:  new Date().getFullYear(),
  plate: '',
  fuel:  'E10',
  tankSize: 50,
  avgConsumption: 6.5,
  color: COLORS[0],
})

export function VehicleEditModal({ open, onClose, onSave, onDelete, vehicle }: VehicleEditModalProps) {
  const t = useT()
  const [draft, setDraft] = useState<Vehicle>(vehicle ?? emptyVehicle())
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      setDraft(vehicle ?? emptyVehicle())
      setErrors({})
    }
  }, [open, vehicle])

  const update = <K extends keyof Vehicle>(key: K, value: Vehicle[K]) => {
    setDraft(d => ({ ...d, [key]: value }))
    if (errors[key as string]) {
      const { [key as string]: _omit, ...rest } = errors
      void _omit
      setErrors(rest)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!draft.name.trim())  errs.name  = t('validation.required')
    if (!draft.brand.trim()) errs.brand = t('validation.required')
    if (!draft.model.trim()) errs.model = t('validation.required')
    if (draft.year < 1900 || draft.year > new Date().getFullYear() + 1) errs.year = t('validation.yearInvalid')
    if (draft.tankSize < 1 || draft.tankSize > 500) errs.tankSize = '1–500 L'
    if (draft.avgConsumption < 0 || draft.avgConsumption > 50) errs.avgConsumption = '0–50'
    if (Object.keys(errs).length) { setErrors(errs); return }
    onSave({ ...draft, name: draft.name.trim() })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={vehicle ? 'Fahrzeug bearbeiten' : 'Fahrzeug hinzufügen'}
      description="Trage die Daten deines Fahrzeugs ein — TankPilot berechnet damit Verbrauch & Kosten."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* Icon + name + color */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">Symbol</p>
            <div className="grid grid-cols-7 gap-1 sm:grid-cols-4">
              {ICONS.map(icon => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => update('icon', icon)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition-all ${
                    draft.icon === icon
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

          <div className="flex-1 flex flex-col gap-3">
            <Input
              label="Bezeichnung"
              placeholder="z. B. Mein Pendler-Auto"
              leftIcon={<Car />}
              value={draft.name}
              onChange={e => update('name', e.target.value)}
              error={errors.name}
            />
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-2 flex items-center gap-1.5"><Palette className="h-3 w-3" /> Farbe</p>
              <div className="flex flex-wrap gap-2">
                {COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => update('color', c)}
                    className={`relative h-7 w-7 rounded-full border-2 transition-all hover:scale-110 ${
                      draft.color === c ? 'border-white ring-2 ring-offset-2 ring-offset-[var(--bg-elev-2)] ring-[var(--border-strong)]' : 'border-transparent'
                    }`}
                    style={{ background: c }}
                    aria-label={`Farbe ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Brand + model */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label="Marke"  placeholder="VW, BMW, Tesla…" value={draft.brand} onChange={e => update('brand', e.target.value)} error={errors.brand} />
          <Input label="Modell" placeholder="Golf, X3, Model 3" value={draft.model} onChange={e => update('model', e.target.value)} error={errors.model} />
        </div>

        {/* Year + plate */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Baujahr"
            type="number"
            leftIcon={<Calendar />}
            value={draft.year}
            onChange={e => update('year', Number(e.target.value))}
            error={errors.year}
            min={1900}
            max={new Date().getFullYear() + 1}
          />
          <Input
            label="Kennzeichen"
            placeholder="M-TP 2024"
            leftIcon={<Hash />}
            value={draft.plate}
            onChange={e => update('plate', e.target.value.toUpperCase())}
          />
        </div>

        {/* Fuel + tank + consumption */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            label="Kraftstoffart"
            value={draft.fuel}
            onChange={e => update('fuel', e.target.value as Vehicle['fuel'])}
          >
            {FUELS.map(f => <option key={f}>{f}</option>)}
          </Select>
          <Input
            label="Tankvolumen (L)"
            type="number"
            leftIcon={<Fuel />}
            value={draft.tankSize}
            onChange={e => update('tankSize', Number(e.target.value))}
            error={errors.tankSize}
            min={1}
            max={500}
          />
          <Input
            label="Ø Verbrauch L/100km"
            type="number"
            step="0.1"
            leftIcon={<Gauge />}
            value={draft.avgConsumption}
            onChange={e => update('avgConsumption', Number(e.target.value))}
            error={errors.avgConsumption}
            min={0}
            max={50}
          />
        </div>

        {/* Preview */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-2">Vorschau</p>
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl" style={{ background: `${draft.color}22`, border: `1px solid ${draft.color}55` }}>
              {draft.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <p className="font-semibold text-[var(--text-primary)] truncate">{draft.name || draft.brand + ' ' + draft.model || '—'}</p>
                <Badge variant="brand">{draft.fuel}</Badge>
              </div>
              <p className="text-xs text-[var(--text-tertiary)] truncate">
                {draft.brand || '—'} {draft.model} · {draft.year} · {draft.plate || '—'}
              </p>
              <p className="mt-1 text-[10px] text-[var(--text-disabled)]">
                Tank {draft.tankSize} L · Verbrauch {draft.avgConsumption} L/100km · Reichweite ≈ {Math.round((draft.tankSize / draft.avgConsumption) * 100)} km
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
          {vehicle && onDelete ? (
            <Button type="button" variant="danger" onClick={() => onDelete(vehicle.id)}>Löschen</Button>
          ) : <div />}
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Abbrechen</Button>
            <Button type="submit" variant="primary">{vehicle ? 'Speichern' : 'Hinzufügen'}</Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
