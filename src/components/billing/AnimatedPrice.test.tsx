import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { AnimatedPrice, ComparePrice } from './AnimatedPrice'

describe('AnimatedPrice', () => {
  it('renders the current value formatted as currency', () => {
    render(<AnimatedPrice value={9.99} />)
    expect(screen.getByText(/9,99/)).toBeInTheDocument()
  })

  it('respects numericOnly flag', () => {
    render(<AnimatedPrice value={4.99} numericOnly />)
    expect(screen.getByText('4,99')).toBeInTheDocument()
  })

  it('uses provided locale for formatting', () => {
    render(<AnimatedPrice value={4.99} locale="en-US" currency="USD" />)
    // en-US format uses dot
    expect(screen.getByText(/4\.99/)).toBeInTheDocument()
  })
})

describe('ComparePrice', () => {
  it('shows both from-strikethrough and to-price when discounted', () => {
    const { container } = render(<ComparePrice fromCents={499} toCents={399} />)
    const text = container.textContent ?? ''
    expect(text).toContain('4,99')
    expect(text).toContain('3,99')
  })

  it('shows percentage savings badge', () => {
    render(<ComparePrice fromCents={500} toCents={400} />)
    // 500→400 = 20% off
    expect(screen.getByText('−20%')).toBeInTheDocument()
  })

  it('hides badge when showBadge=false', () => {
    render(<ComparePrice fromCents={500} toCents={400} showBadge={false} />)
    expect(screen.queryByText(/−\d+%/)).not.toBeInTheDocument()
  })

  it('does NOT show from-price when there is no discount', () => {
    const { container } = render(<ComparePrice fromCents={500} toCents={500} />)
    const text = container.textContent ?? ''
    // Should only appear once (the current price), not twice
    const occurrences = text.match(/5,00/g)?.length ?? 0
    expect(occurrences).toBe(1)
    expect(screen.queryByText(/−\d+%/)).not.toBeInTheDocument()
  })

  it('renders optional suffix', () => {
    render(<ComparePrice fromCents={499} toCents={399} suffix="/ Monat" />)
    expect(screen.getByText('/ Monat')).toBeInTheDocument()
  })

  it('handles 100% discount safely', () => {
    render(<ComparePrice fromCents={500} toCents={0} />)
    expect(screen.getByText('−100%')).toBeInTheDocument()
  })

  it('handles zero fromCents without dividing by zero', () => {
    const { container } = render(<ComparePrice fromCents={0} toCents={0} />)
    // No badge, no NaN
    expect(container.textContent).not.toContain('NaN')
  })

  it('respects custom currency code', () => {
    const { container } = render(<ComparePrice fromCents={500} toCents={400} currency="USD" locale="en-US" />)
    expect(container.textContent).toContain('$')
  })
})
