// Inline mini card brand badge (VISA, MC, AMEX, …) used by the payment,
// card preview, and review steps of the checkout flow.
import { detectCardBrand } from '../../billing/payment'

export const BrandLogo = ({ brand }: { brand: ReturnType<typeof detectCardBrand>['name'] }) => {
  const txt: Record<string, string> = { visa: 'VISA', mastercard: 'MC', amex: 'AMEX', discover: 'DISC', jcb: 'JCB', diners: 'DC', unknown: '••••' }
  const color: Record<string, string> = {
    visa: '#1A1F71', mastercard: '#EB001B', amex: '#006FCF',
    discover: '#FF6000', jcb: '#0E4C96', diners: '#0079BE', unknown: '#999',
  }
  return (
    <span
      className="inline-flex h-5 items-center justify-center rounded px-1.5 text-[9px] font-bold text-white"
      style={{ background: color[brand] }}
    >
      {txt[brand]}
    </span>
  )
}
