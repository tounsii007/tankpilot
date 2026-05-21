// Step 1 of the checkout flow: collects the billing address that will appear
// on the invoice. Uses the geocoded `AddressAutocomplete` for the street line.
import { motion } from 'framer-motion'
import { User, Mail } from 'lucide-react'
import { Input } from '../../components/ui'
import { AddressAutocomplete } from '../../components/ui/AddressAutocomplete'
import type { GeoResult } from '../../hooks/useGeocoder'

export function BillingStep({
  value, errors, onChange, onAddressResolved,
}: {
  value: { fullName: string; email: string; company: string; street: string; postal: string; city: string; country: string }
  errors: Record<string, string>
  onChange: (k: keyof typeof value, v: string) => void
  onAddressResolved: (r: GeoResult) => void
}) {
  return (
    <motion.section
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl glass p-6"
    >
      <h2 className="text-lg font-bold text-[var(--text-primary)] mb-1">Rechnungsadresse</h2>
      <p className="text-xs text-[var(--text-tertiary)] mb-5">Wir senden die Rechnung an diese Adresse.</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Vollständiger Name" leftIcon={<User />} value={value.fullName} onChange={e => onChange('fullName', e.target.value)} error={errors.fullName} />
        <Input label="E-Mail" type="email" leftIcon={<Mail />} value={value.email} onChange={e => onChange('email', e.target.value)} error={errors.email} placeholder="rechnung@beispiel.de" />
      </div>
      <div className="mt-4">
        <Input label="Firma (optional)" value={value.company} onChange={e => onChange('company', e.target.value)} />
      </div>
      <div className="mt-4">
        <AddressAutocomplete
          label="Straße & Hausnummer"
          placeholder="Hauptstraße 12"
          value={value.street}
          onChange={(v) => onChange('street', v)}
          onResolve={onAddressResolved}
          error={errors.street}
          countryCodes={value.country.toLowerCase()}
          autoComplete="street-address"
        />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-4">
        <Input label="PLZ" value={value.postal} onChange={e => onChange('postal', e.target.value)} error={errors.postal} placeholder="80331" />
        <div className="col-span-2">
          <Input label="Stadt" value={value.city} onChange={e => onChange('city', e.target.value)} error={errors.city} placeholder="München" />
        </div>
      </div>
      <div className="mt-4">
        <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Land</label>
        <select
          value={value.country}
          onChange={e => onChange('country', e.target.value)}
          className="h-10 w-full rounded-xl border border-[var(--border-default)] glass px-3 text-sm text-[var(--text-primary)] bg-transparent outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
        >
          <option value="DE">Deutschland</option>
          <option value="AT">Österreich</option>
          <option value="CH">Schweiz</option>
          <option value="FR">Frankreich</option>
        </select>
      </div>
    </motion.section>
  )
}
