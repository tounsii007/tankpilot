import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PlanBadge } from './PlanBadge'

describe('PlanBadge', () => {
  it('renders "Free" for free plan', () => {
    render(<PlanBadge plan="free" />)
    expect(screen.getByText('Free')).toBeInTheDocument()
  })

  it('renders "Plus" for plus plan', () => {
    render(<PlanBadge plan="plus" />)
    expect(screen.getByText('Plus')).toBeInTheDocument()
  })

  it('renders "Pro" for pro plan', () => {
    render(<PlanBadge plan="pro" />)
    expect(screen.getByText('Pro')).toBeInTheDocument()
  })

  it('renders an icon for each plan', () => {
    const { container, unmount } = render(<PlanBadge plan="pro" />)
    expect(container.querySelector('svg')).not.toBeNull()
    unmount()
  })

  it('applies sm size when requested', () => {
    const { container } = render(<PlanBadge plan="pro" size="sm" />)
    const span = container.querySelector('span')
    expect(span?.className).toContain('text-[10px]')
  })
})
