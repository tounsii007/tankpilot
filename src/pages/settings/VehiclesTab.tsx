/* Vehicles tab — CRUD over /api/user/vehicles, backed by VehicleEditModal.
 * Client-side draft IDs (prefixed with 'v_') are treated as new and only
 * persisted on save. Includes a small Stat helper for the per-card metrics. */
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Car, Plus, Pencil, Trash2, Gauge, TrendingDown, Fuel as FuelIcon,
} from 'lucide-react'
import {
  Card, Button, Badge, useToast, Spinner,
} from '../../components/ui'
import { useT } from '../../i18n/LocaleContext'
import { VehicleEditModal, type Vehicle } from '../../components/settings/VehicleEditModal'
import { api, ApiError } from '../../api/client'

export function VehiclesTab() {
  const t = useT()
  const toast = useToast()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Vehicle | null>(null)

  useEffect(() => {
    let cancelled = false
    api<{ vehicles: Vehicle[] }>('/api/user/vehicles')
      .then(r => {
        if (!cancelled) {
          setVehicles(r.vehicles)
          setLoading(false)
        }
      })
      .catch(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const open = (v: Vehicle | null) => { setEditing(v); setModalOpen(true) }
  const close = () => { setModalOpen(false); setEditing(null) }

  const save = async (v: Vehicle) => {
    try {
      // VehicleEditModal generates client-side IDs like 'v_<timestamp>' for new
      // vehicles — treat anything matching that pattern as "new"
      const isNew = v.id.startsWith('v_') || !vehicles.find(x => x.id === v.id)
      const body = {
        icon: v.icon, name: v.name, brand: v.brand, model: v.model,
        year: v.year, plate: v.plate || null, fuel: v.fuel,
        tankSize: v.tankSize, avgConsumption: v.avgConsumption, color: v.color,
      }
      if (isNew) {
        const result = await api<{ vehicle: Vehicle }>('/api/user/vehicles', { method: 'POST', body })
        setVehicles(list => [...list, result.vehicle])
        toast.success(t('toast.vehicleAdded'), result.vehicle.name)
      } else {
        const result = await api<{ vehicle: Vehicle }>(`/api/user/vehicles/${v.id}`, { method: 'PATCH', body })
        setVehicles(list => list.map(x => x.id === v.id ? result.vehicle : x))
        toast.success(t('toast.vehicleUpdated'), result.vehicle.name)
      }
      close()
    } catch (err) {
      toast.error(t('toast.saveFailed'), err instanceof ApiError ? err.message : '')
    }
  }

  const del = async (id: string) => {
    const v = vehicles.find(x => x.id === id)
    try {
      // Only call API for server-persisted IDs (not client-side draft IDs)
      if (!id.startsWith('v_')) {
        await api(`/api/user/vehicles/${id}`, { method: 'DELETE' })
      }
      setVehicles(list => list.filter(x => x.id !== id))
      close()
      if (v) toast.warning(t('toast.vehicleRemoved'), v.name)
    } catch (err) {
      toast.error(t('toast.deleteFailed'), err instanceof ApiError ? err.message : '')
    }
  }

  if (loading) {
    return (
      <Card padding="md">
        <div className="flex items-center justify-center py-12">
          <Spinner size="md" />
        </div>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {vehicles.length === 0 ? (
        <Card padding="lg">
          <div className="text-center py-8">
            <Car className="mx-auto h-12 w-12 text-[var(--text-disabled)] mb-3" />
            <p className="text-sm font-medium text-[var(--text-secondary)]">Noch keine Fahrzeuge</p>
            <p className="mt-1 text-xs text-[var(--text-disabled)]">Füge dein erstes Fahrzeug hinzu, um Tankkosten zu verfolgen.</p>
          </div>
        </Card>
      ) : (
        vehicles.map(v => (
          <motion.div
            key={v.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <Card padding="md">
              <div className="flex items-start gap-4">
                {/* Color stripe + icon */}
                <div
                  className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-3xl"
                  style={{ background: `${v.color}1f`, border: `1px solid ${v.color}55` }}
                >
                  {v.icon}
                  <span
                    className="absolute -bottom-1 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full"
                    style={{ background: v.color }}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <p className="font-semibold text-[var(--text-primary)]">{v.name}</p>
                    <Badge variant="brand">{v.fuel}</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-tertiary)]">
                    {v.brand} {v.model} · {v.year} · {v.plate}
                  </p>

                  {/* Stats row */}
                  <div className="mt-2 grid grid-cols-3 gap-2 max-w-md">
                    <Stat icon={<FuelIcon />}     label="Tank"      value={`${v.tankSize} L`} />
                    <Stat icon={<Gauge />}        label="Verbrauch" value={`${v.avgConsumption} L`} sub="/ 100 km" />
                    <Stat icon={<TrendingDown />} label="Reichweite" value={`${Math.round((v.tankSize / v.avgConsumption) * 100)} km`} />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 shrink-0">
                  <Button variant="ghost" size="sm" icon={<Pencil />} onClick={() => open(v)}>{t('common.edit')}</Button>
                  <Button variant="danger" size="sm" icon={<Trash2 />} onClick={() => del(v.id)}>{t('common.remove')}</Button>
                </div>
              </div>
            </Card>
          </motion.div>
        ))
      )}

      <Button variant="secondary" fullWidth icon={<Plus />} onClick={() => open(null)}>
        {t('settings.addVehicle')}
      </Button>

      <VehicleEditModal
        open={modalOpen}
        onClose={close}
        onSave={save}
        onDelete={editing ? del : undefined}
        vehicle={editing}
      />
    </div>
  )
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-2.5 py-1.5">
      <p className="text-[9px] font-semibold uppercase tracking-wide text-[var(--text-disabled)] flex items-center gap-1">
        <span className="[&_svg]:h-2.5 [&_svg]:w-2.5">{icon}</span>
        {label}
      </p>
      <p className="text-sm font-bold tabular-nums text-[var(--text-primary)] leading-none mt-0.5">
        {value}
        {sub && <span className="text-[9px] font-normal text-[var(--text-tertiary)] ml-0.5">{sub}</span>}
      </p>
    </div>
  )
}
