/* Language & Region tab — locale, currency, and unit selection.
 * Locale syncs via LocaleContext; currency/unit are persisted to localStorage.
 * Includes a live preview of how numbers/dates render with the current choice. */
import { useState } from 'react'
import { Check } from 'lucide-react'
import {
  Card, CardTitle, CardContent, useToast,
  FlagIcon, LanguageSelect, FancySelect, CurrencyIcon, UnitIcon,
  type FancyOption,
} from '../../components/ui'
import { useLocale, useT, type Locale } from '../../i18n/LocaleContext'

const LOCALE_TO_BCP47: Record<Locale, string> = { de: 'de-DE', en: 'en-GB', fr: 'fr-FR' }

// (CURRENCY_LOCALE mapping removed — use locale directly with Intl APIs)

function formatCurrency(amount: number, currency: string, locale: Locale): string {
  try {
    return new Intl.NumberFormat(LOCALE_TO_BCP47[locale], { style: 'currency', currency }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(LOCALE_TO_BCP47[locale], { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(value)
}

function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TO_BCP47[locale], { dateStyle: 'long' }).format(date)
}

export function LanguageTab() {
  const t = useT()
  const toast = useToast()
  const { locale, setLocale } = useLocale()
  const [currency, setCurrency] = useState(() => localStorage.getItem('tp-currency') ?? 'EUR')
  const [unit, setUnit] = useState(() => localStorage.getItem('tp-unit') ?? 'L')

  const LANG_OPTIONS = [
    { value: 'de' as Locale, label: t('settings.langDe'), native: 'Deutsch' },
    { value: 'en' as Locale, label: t('settings.langEn'), native: 'English' },
    { value: 'fr' as Locale, label: t('settings.langFr'), native: 'Français' },
  ]

  const handleLocaleChange = (v: Locale) => {
    setLocale(v)
    const labels: Record<Locale, string> = { de: 'Deutsch', en: 'English', fr: 'Français' }
    setTimeout(() => toast.success(t('settings.toastLangChanged'), labels[v]), 100)
  }

  type CurrencyCode = 'EUR' | 'CHF' | 'USD' | 'GBP'
  type UnitCode     = 'L' | 'gal'

  const handleCurrency = (v: CurrencyCode) => {
    setCurrency(v)
    localStorage.setItem('tp-currency', v)
  }

  const handleUnit = (v: UnitCode) => {
    setUnit(v)
    localStorage.setItem('tp-unit', v)
  }

  const CURRENCY_OPTIONS: FancyOption<CurrencyCode>[] = [
    { value: 'EUR', label: t('settings.curEur'), subLabel: 'Europäische Union',         icon: <CurrencyIcon code="EUR" /> },
    { value: 'CHF', label: t('settings.curChf'), subLabel: 'Schweiz, Liechtenstein',    icon: <CurrencyIcon code="CHF" /> },
    { value: 'USD', label: t('settings.curUsd'), subLabel: 'Vereinigte Staaten',        icon: <CurrencyIcon code="USD" /> },
    { value: 'GBP', label: t('settings.curGbp'), subLabel: 'Vereinigtes Königreich',    icon: <CurrencyIcon code="GBP" /> },
  ]

  const UNIT_OPTIONS: FancyOption<UnitCode>[] = [
    { value: 'L',   label: t('settings.unitLiter'),  subLabel: 'Metrisches System',  icon: <UnitIcon unit="L" /> },
    { value: 'gal', label: t('settings.unitGallon'), subLabel: 'US-Maßeinheit',     icon: <UnitIcon unit="gal" /> },
  ]

  // Live preview values
  const samplePrice = 1.789
  const sampleAmount = 127.45
  const today = new Date()

  return (
    <div className="flex flex-col gap-5">
      <Card padding="md" className="!overflow-visible">
        <CardTitle>
          <span className="flex items-center gap-2">
            <FlagIcon locale={locale} size={20} />
            {t('settings.language')}
          </span>
        </CardTitle>
        <CardContent>
          <div className="flex flex-col gap-4">
            <LanguageSelect
              label={t('settings.lang')}
              value={locale}
              onChange={handleLocaleChange}
              options={LANG_OPTIONS}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FancySelect<CurrencyCode>
                label={t('settings.currency')}
                value={currency as CurrencyCode}
                onChange={handleCurrency}
                options={CURRENCY_OPTIONS}
              />
              <FancySelect<UnitCode>
                label={t('settings.unit')}
                value={unit as UnitCode}
                onChange={handleUnit}
                options={UNIT_OPTIONS}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live preview */}
      <Card padding="md">
        <CardTitle>{t('settings.preview')}</CardTitle>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <PreviewRow
              label={t('settings.previewPrice')}
              value={
                <span>
                  {formatNumber(samplePrice, locale)}{' '}
                  <span className="text-[var(--text-tertiary)] text-xs">{currency === 'EUR' ? '€' : currency} / {unit}</span>
                </span>
              }
            />
            <PreviewRow
              label={t('settings.previewMonthly')}
              value={formatCurrency(sampleAmount, currency, locale)}
            />
            <PreviewRow
              label={t('settings.previewDate')}
              value={formatDate(today, locale)}
            />
          </div>
        </CardContent>
      </Card>

      {/* All languages strip — visual feedback */}
      <Card padding="md">
        <CardTitle>{t('settings.availableLangs')}</CardTitle>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {LANG_OPTIONS.map(opt => {
              const active = opt.value === locale
              return (
                <button
                  key={opt.value}
                  onClick={() => handleLocaleChange(opt.value)}
                  className={`group flex items-center gap-2 rounded-xl border px-3 py-2 transition-all duration-200 ${
                    active
                      ? 'border-[oklch(0.65_0.24_252/0.5)] bg-[oklch(0.65_0.24_252/0.1)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.12)]'
                      : 'border-[var(--border-default)] hover:border-[var(--border-strong)] hover:bg-[var(--border-subtle)]'
                  }`}
                >
                  <FlagIcon locale={opt.value} size={20} />
                  <span className={`text-sm font-medium ${active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
                    {opt.native}
                  </span>
                  {active && <Check className="h-3.5 w-3.5 text-[oklch(0.82_0.16_200)]" />}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function PreviewRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-4 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">{label}</p>
      <p className="mt-1 text-base font-semibold text-[var(--text-primary)] tabular-nums">{value}</p>
    </div>
  )
}
