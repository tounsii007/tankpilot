import { useState } from 'react'
import { CreditCard } from 'lucide-react'
import { Button, Modal, Input } from '../../components/ui'
import {
  formatCardNumber, detectCardBrand, luhnValid, formatExpiry, expiryValid, cvcValid,
} from '../../billing/payment'

export function AddCardModal({ open, onClose, onSave }: {
  open: boolean
  onClose: () => void
  onSave: (label: string, expiry: string) => void
}) {
  const [number, setNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const brand = detectCardBrand(number)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!luhnValid(number)) errs.number = 'Ungültige Kartennummer'
    if (!expiryValid(expiry)) errs.expiry = 'Ungültiges Ablaufdatum'
    if (!cvcValid(cvc, brand)) errs.cvc = `${brand.cvcLength}-stelliger Code`
    setErrors(errs)
    if (Object.keys(errs).length) return

    const last4 = number.replace(/\s/g, '').slice(-4)
    const label = `${brand.name === 'unknown' ? 'Karte' : brand.name.toUpperCase()} •••• ${last4}`
    onSave(label, expiry)
    setNumber(''); setExpiry(''); setCvc(''); setErrors({})
  }

  return (
    <Modal open={open} onClose={onClose} title="Karte hinzufügen" size="md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input
          label="Kartennummer"
          value={number}
          onChange={e => setNumber(formatCardNumber(e.target.value))}
          placeholder="4242 4242 4242 4242"
          leftIcon={<CreditCard />}
          error={errors.number}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Ablauf"
            value={expiry}
            onChange={e => setExpiry(formatExpiry(e.target.value))}
            placeholder="12/28"
            error={errors.expiry}
          />
          <Input
            label="CVC"
            value={cvc}
            onChange={e => setCvc(e.target.value.replace(/\D/g, '').slice(0, brand.cvcLength))}
            placeholder={brand.cvcLength === 4 ? '1234' : '123'}
            error={errors.cvc}
            maxLength={brand.cvcLength}
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <Button type="button" variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button type="submit" variant="primary">Karte speichern</Button>
        </div>
      </form>
    </Modal>
  )
}
