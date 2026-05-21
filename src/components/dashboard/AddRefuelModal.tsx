import { useState, useEffect } from 'react'
import { Fuel, Euro, Gauge, MapPin, FileText, Calendar } from 'lucide-react'
import { Modal, Input, FancySelect, Button, useToast, type FancyOption } from '../ui'
import { api, ApiError } from '../../api/client'
import { useT } from '../../i18n/LocaleContext'

interface Vehicle {
  id: string
  icon: string
  name: string
  fuel: string
}

interface AddRefuelModalProps {
  open: boolean
  onClose: () => void
  onCreated: () => void
}

export function AddRefuelModal({ open, onClose, onCreated }: AddRefuelModalProps) {
  const toast = useToast()
  const t = useT()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [submitting, setSubmitting] = useState(false)

  const [vehicleId, setVehicleId]         = useState<string>('')
  const [fuelType, setFuelType]           = useState<'E10' | 'E5' | 'Super Plus' | 'Diesel' | 'Autogas' | 'Strom'>('E10')
  const [liters, setLiters]               = useState('')
  const [pricePerLiter, setPricePerLiter] = useState('')
  const [stationName, setStationName]     = useState('')
  const [stationBrand, setStationBrand]   = useState('')
  const [odometerKm, setOdometerKm]       = useState('')
  const [notes, setNotes]                 = useState('')
  const [refueledAt, setRefueledAt]       = useState(toDateTimeLocal(new Date()))
  const [errors, setErrors]               = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    api<{ vehicles: Vehicle[] }>('/api/user/vehicles')
      .then(r => {
        setVehicles(r.vehicles)
        if (r.vehicles.length > 0 && !vehicleId) {
          setVehicleId(r.vehicles[0].id)
          setFuelType((r.vehicles[0].fuel as typeof fuelType) ?? 'E10')
        }
      })
      .catch(() => { /* ignore */ })
    // Re-stamp the timestamp every time modal opens
    setRefueledAt(toDateTimeLocal(new Date()))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const litersNum = parseFloat(liters.replace(',', '.'))
  const pplNum    = parseFloat(pricePerLiter.replace(',', '.'))
  const total = !isNaN(litersNum) && !isNaN(pplNum) ? litersNum * pplNum : 0

  const VEHICLE_OPTIONS: FancyOption<string>[] = [
    { value: '', label: 'Kein Fahrzeug', subLabel: 'Refuel ohne Zuordnung' },
    ...vehicles.map(v => ({
      value: v.id,
      label: v.name,
      subLabel: `${v.fuel}`,
      icon: <span className="text-base">{v.icon}</span>,
    })),
  ]

  const FUEL_OPTIONS: FancyOption<typeof fuelType>[] = [
    { value: 'E10',         label: 'E10',         subLabel: 'Super E10' },
    { value: 'E5',          label: 'E5',          subLabel: 'Super E5'  },
    { value: 'Super Plus',  label: 'Super Plus',  subLabel: '98 ROZ'    },
    { value: 'Diesel',      label: 'Diesel',      subLabel: ''          },
    { value: 'Autogas',     label: 'Autogas',     subLabel: 'LPG'       },
    { value: 'Strom',       label: 'Strom',       subLabel: 'Elektro'   },
  ]

  const validate = () => {
    const e: Record<string, string> = {}
    if (isNaN(litersNum) || litersNum <= 0) e.liters = 'Liter eingeben'
    if (isNaN(pplNum) || pplNum <= 0)       e.pricePerLiter = 'Preis eingeben'
    if (odometerKm && !/^\d+$/.test(odometerKm)) e.odometerKm = 'Nur Zahlen'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setSubmitting(true)
    try {
      await api('/api/refuels', {
        method: 'POST',
        body: {
          vehicleId: vehicleId || null,
          fuelType,
          liters: litersNum,
          pricePerLiter: pplNum,
          stationName: stationName.trim() || null,
          stationBrand: stationBrand.trim() || null,
          odometerKm: odometerKm ? parseInt(odometerKm, 10) : null,
          notes: notes.trim() || null,
          refueledAt: new Date(refueledAt).getTime(),
        },
      })
      toast.success(t('toast.refuelSaved'), `${litersNum.toFixed(2)} L · ${total.toFixed(2).replace('.', ',')} €`)
      // Reset
      setLiters(''); setPricePerLiter(''); setStationName(''); setStationBrand('')
      setOdometerKm(''); setNotes('')
      onCreated()
      onClose()
    } catch (err) {
      toast.error(t('toast.saveFailed'), err instanceof ApiError ? err.message : '')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tankvorgang erfassen"
      description="Erfasse einen neuen Tankvorgang manuell, um deine Statistiken aktuell zu halten."
      size="lg"
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        {vehicles.length > 0 && (
          <FancySelect
            label="Fahrzeug"
            value={vehicleId}
            onChange={setVehicleId}
            options={VEHICLE_OPTIONS}
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          <FancySelect
            label="Kraftstoff"
            value={fuelType}
            onChange={(v) => setFuelType(v)}
            options={FUEL_OPTIONS}
          />
          <Input
            type="datetime-local"
            label="Zeitpunkt"
            leftIcon={<Calendar />}
            value={refueledAt}
            onChange={e => setRefueledAt(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Menge (L)"
            type="number"
            step="0.01"
            leftIcon={<Fuel />}
            value={liters}
            onChange={e => setLiters(e.target.value)}
            error={errors.liters}
            placeholder="45.30"
          />
          <Input
            label="Preis / Liter (€)"
            type="number"
            step="0.001"
            leftIcon={<Euro />}
            value={pricePerLiter}
            onChange={e => setPricePerLiter(e.target.value)}
            error={errors.pricePerLiter}
            placeholder="1.789"
          />
        </div>

        {/* Live total */}
        <div className="flex items-center justify-between rounded-xl border border-[oklch(0.65_0.24_252/0.25)] bg-[oklch(0.65_0.24_252/0.08)] px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">Gesamtkosten</span>
          <span className="text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {total.toFixed(2).replace('.', ',')} €
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Tankstelle (Name)"
            leftIcon={<MapPin />}
            value={stationName}
            onChange={e => setStationName(e.target.value)}
            placeholder="ARAL Hauptstraße"
          />
          <Input
            label="Marke"
            value={stationBrand}
            onChange={e => setStationBrand(e.target.value)}
            placeholder="ARAL"
          />
        </div>

        <Input
          label="Kilometerstand (optional)"
          type="number"
          leftIcon={<Gauge />}
          value={odometerKm}
          onChange={e => setOdometerKm(e.target.value)}
          error={errors.odometerKm}
          placeholder="45 230"
        />

        <Input
          label="Notiz (optional)"
          leftIcon={<FileText />}
          value={notes}
          onChange={e => setNotes(e.target.value)}
        />

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button type="submit" variant="primary" loading={submitting}>Tankvorgang speichern</Button>
        </div>
      </form>
    </Modal>
  )
}

function toDateTimeLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
