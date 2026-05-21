import { FileText } from 'lucide-react'
import { Badge, useToast } from '../../components/ui'
import { useT } from '../../i18n/LocaleContext'
import type { Invoice } from '../../billing/invoices'

export function InvoiceRow({ invoice }: { invoice: Invoice }) {
  const toast = useToast()
  const t = useT()
  return (
    <div className="flex items-center gap-4 px-5 py-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-elev-3)] text-[var(--text-secondary)]">
        <FileText className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-[var(--text-primary)]">{invoice.description}</p>
          {invoice.status === 'paid'    && <Badge variant="success" size="sm" dot>Bezahlt</Badge>}
          {invoice.status === 'pending' && <Badge variant="warning" size="sm" dot>Ausstehend</Badge>}
          {invoice.status === 'failed'  && <Badge variant="danger"  size="sm" dot>Fehlgeschlagen</Badge>}
        </div>
        <p className="text-xs text-[var(--text-tertiary)] font-mono">
          {invoice.number} · {new Date(invoice.date).toLocaleDateString('de-DE')} · {invoice.paymentMethod}
        </p>
      </div>
      <div className="text-right">
        <p className="font-semibold text-[var(--text-primary)] tabular-nums">
          {invoice.amountTotal.toFixed(2).replace('.', ',')} €
        </p>
        <button
          onClick={() => toast.info(t('toast.invoiceDownload'), invoice.number)}
          className="text-xs text-[oklch(0.82_0.16_200)] hover:underline"
        >
          PDF
        </button>
      </div>
    </div>
  )
}
