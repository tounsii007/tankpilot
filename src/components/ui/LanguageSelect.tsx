import { FancySelect, type FancyOption } from './FancySelect'
import { FlagIcon } from './FlagIcon'
import type { Locale } from '../../i18n/LocaleContext'

interface LanguageOption {
  value: Locale
  label: string
  native: string
}

interface LanguageSelectProps {
  value: Locale
  onChange: (v: Locale) => void
  options: LanguageOption[]
  label?: string
}

/**
 * Backwards-compatible wrapper around the new <FancySelect> that uses
 * a portal-based dropdown — so the list is no longer clipped by parent
 * cards with overflow:hidden.
 */
export function LanguageSelect({ value, onChange, options, label }: LanguageSelectProps) {
  const fancyOptions: FancyOption<Locale>[] = options.map(o => ({
    value:    o.value,
    label:    o.native,
    subLabel: o.label,
    icon:     <FlagIcon locale={o.value} size={20} />,
  }))

  return (
    <FancySelect<Locale>
      value={value}
      onChange={onChange}
      options={fancyOptions}
      label={label}
    />
  )
}
