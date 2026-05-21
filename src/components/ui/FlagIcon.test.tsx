import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FlagIcon } from './FlagIcon'

describe('FlagIcon', () => {
  it('renders a German flag for locale="de"', () => {
    render(<FlagIcon locale="de" />)
    const el = screen.getByRole('img')
    expect(el).toHaveAccessibleName('Deutsch')
  })

  it('renders an English/UK flag for locale="en"', () => {
    render(<FlagIcon locale="en" />)
    expect(screen.getByRole('img')).toHaveAccessibleName('English')
  })

  it('renders a French flag for locale="fr"', () => {
    render(<FlagIcon locale="fr" />)
    expect(screen.getByRole('img')).toHaveAccessibleName('Français')
  })

  it('respects custom size prop', () => {
    render(<FlagIcon locale="de" size={32} />)
    const el = screen.getByRole('img')
    expect(el).toHaveStyle({ width: '32px' })
  })

  it('uses 4:3 aspect ratio', () => {
    render(<FlagIcon locale="de" size={24} />)
    const el = screen.getByRole('img')
    // Height = width * 3 / 4
    expect(el).toHaveStyle({ width: '24px', height: '18px' })
  })

  it('accepts a custom title override', () => {
    render(<FlagIcon locale="de" title="German flag" />)
    expect(screen.getByRole('img')).toHaveAccessibleName('German flag')
  })

  it('all three locales contain SVG content', () => {
    const locales = ['de', 'en', 'fr'] as const
    for (const locale of locales) {
      const { container, unmount } = render(<FlagIcon locale={locale} />)
      const svg = container.querySelector('svg')
      expect(svg, `Expected SVG for locale ${locale}`).not.toBeNull()
      unmount()
    }
  })
})
