import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CurrencyIcon, UnitIcon } from './CurrencyIcon'

describe('CurrencyIcon', () => {
  it('renders € for EUR', () => {
    render(<CurrencyIcon code="EUR" />)
    expect(screen.getByText('€')).toBeInTheDocument()
  })

  it('renders Fr for CHF', () => {
    render(<CurrencyIcon code="CHF" />)
    expect(screen.getByText('Fr')).toBeInTheDocument()
  })

  it('renders $ for USD', () => {
    render(<CurrencyIcon code="USD" />)
    expect(screen.getByText('$')).toBeInTheDocument()
  })

  it('renders £ for GBP', () => {
    render(<CurrencyIcon code="GBP" />)
    expect(screen.getByText('£')).toBeInTheDocument()
  })

  it('respects custom size', () => {
    const { container } = render(<CurrencyIcon code="EUR" size={28} />)
    const span = container.querySelector('span')!
    expect(span.style.width).toBe('28px')
    expect(span.style.height).toBe('28px')
  })

  it('is decorative (aria-hidden)', () => {
    const { container } = render(<CurrencyIcon code="EUR" />)
    expect(container.querySelector('span')).toHaveAttribute('aria-hidden')
  })
})

describe('UnitIcon', () => {
  it('renders L for litre', () => {
    render(<UnitIcon unit="L" />)
    expect(screen.getByText('L')).toBeInTheDocument()
  })

  it('renders G for gallon', () => {
    render(<UnitIcon unit="gal" />)
    expect(screen.getByText('G')).toBeInTheDocument()
  })

  it('respects custom size', () => {
    const { container } = render(<UnitIcon unit="L" size={32} />)
    const span = container.querySelector('span')!
    expect(span.style.width).toBe('32px')
    expect(span.style.height).toBe('32px')
  })
})
