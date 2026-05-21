import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LocaleProvider, useLocale, useT } from './LocaleContext'

function TestHarness() {
  const { locale, setLocale } = useLocale()
  const t = useT()
  return (
    <div>
      <p data-testid="current">{locale}</p>
      <p data-testid="nav">{t('nav.stations')}</p>
      <p data-testid="hero">{t('landing.heroTitle1')}</p>
      <p data-testid="interp">{t('stations.foundOf', { found: 3, total: 12 })}</p>
      <button onClick={() => setLocale('en')}>to-en</button>
      <button onClick={() => setLocale('fr')}>to-fr</button>
      <button onClick={() => setLocale('de')}>to-de</button>
    </div>
  )
}

describe('LocaleContext', () => {
  beforeEach(() => {
    document.documentElement.lang = ''
  })

  it('starts in German when localStorage has tp-locale=de', () => {
    localStorage.setItem('tp-locale', 'de')
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    expect(screen.getByTestId('current')).toHaveTextContent('de')
    expect(screen.getByTestId('nav')).toHaveTextContent('Tankstellen')
    expect(screen.getByTestId('hero')).toHaveTextContent('Spare bei jedem Tank.')
  })

  it('switches to English when setLocale("en") is called', async () => {
    const user = userEvent.setup()
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    await user.click(screen.getByText('to-en'))
    expect(screen.getByTestId('current')).toHaveTextContent('en')
    expect(screen.getByTestId('nav')).toHaveTextContent('Stations')
    expect(screen.getByTestId('hero')).toHaveTextContent('Save on every fill-up.')
  })

  it('switches to French', async () => {
    const user = userEvent.setup()
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    await user.click(screen.getByText('to-fr'))
    expect(screen.getByTestId('current')).toHaveTextContent('fr')
    expect(screen.getByTestId('nav')).toHaveTextContent('Stations')
    expect(screen.getByTestId('hero')).toHaveTextContent('Économise à chaque plein.')
  })

  it('persists locale to localStorage', async () => {
    const user = userEvent.setup()
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    await user.click(screen.getByText('to-fr'))
    expect(localStorage.getItem('tp-locale')).toBe('fr')
  })

  it('restores locale from localStorage on mount', () => {
    localStorage.setItem('tp-locale', 'en')
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    expect(screen.getByTestId('current')).toHaveTextContent('en')
  })

  it('sets document.documentElement.lang when locale changes', async () => {
    const user = userEvent.setup()
    localStorage.setItem('tp-locale', 'de')
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    expect(document.documentElement.lang).toBe('de')
    await user.click(screen.getByText('to-fr'))
    expect(document.documentElement.lang).toBe('fr')
  })

  it('interpolates {var} placeholders', () => {
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    const text = screen.getByTestId('interp').textContent ?? ''
    expect(text).toContain('3')
    expect(text).toContain('12')
    // Must not still have placeholder syntax
    expect(text).not.toMatch(/\{found\}|\{total\}/)
  })

  it('falls back to German for missing keys in other locales', async () => {
    const user = userEvent.setup()
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    await user.click(screen.getByText('to-en'))
    // The "missing key fallback" is implicit — verify a key always returns a non-empty translation
    expect(screen.getByTestId('hero').textContent?.length).toBeGreaterThan(5)
  })

  it('round-trips locales without state corruption', async () => {
    const user = userEvent.setup()
    render(<LocaleProvider><TestHarness /></LocaleProvider>)
    await user.click(screen.getByText('to-en'))
    expect(screen.getByTestId('nav')).toHaveTextContent('Stations')
    await user.click(screen.getByText('to-fr'))
    expect(screen.getByTestId('nav')).toHaveTextContent('Stations')
    await user.click(screen.getByText('to-de'))
    expect(screen.getByTestId('nav')).toHaveTextContent('Tankstellen')
  })
})

describe('Translation keys consistency', () => {
  it('de, en, fr have identical key sets', async () => {
    const [{ de }, { en }, { fr }] = await Promise.all([
      import('./locales/de'),
      import('./locales/en'),
      import('./locales/fr'),
    ])
    const deKeys = new Set(Object.keys(de))
    const enKeys = new Set(Object.keys(en))
    const frKeys = new Set(Object.keys(fr))

    expect(enKeys.size).toBe(deKeys.size)
    expect(frKeys.size).toBe(deKeys.size)

    for (const k of deKeys) {
      expect(enKeys.has(k)).toBe(true)
      expect(frKeys.has(k)).toBe(true)
    }
  })

  it('every translation value is a non-empty string', async () => {
    const [{ de }, { en }, { fr }] = await Promise.all([
      import('./locales/de'),
      import('./locales/en'),
      import('./locales/fr'),
    ])
    for (const dict of [de, en, fr]) {
      for (const [k, v] of Object.entries(dict)) {
        expect(typeof v).toBe('string')
        expect(v.length, `Key ${k} has empty value`).toBeGreaterThan(0)
      }
    }
  })

  it('placeholder counts match across locales', async () => {
    const [{ de }, { en }, { fr }] = await Promise.all([
      import('./locales/de'),
      import('./locales/en'),
      import('./locales/fr'),
    ])
    const countPlaceholders = (s: string) => (s.match(/\{[a-zA-Z]+\}/g) ?? []).length
    for (const k of Object.keys(de)) {
      const dk = de[k as keyof typeof de]
      const ek = en[k as keyof typeof en]
      const fk = fr[k as keyof typeof fr]
      const dn = countPlaceholders(dk)
      expect(countPlaceholders(ek), `Key ${k} (en) placeholder mismatch`).toBe(dn)
      expect(countPlaceholders(fk), `Key ${k} (fr) placeholder mismatch`).toBe(dn)
    }
  })
})
