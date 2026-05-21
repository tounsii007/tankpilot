import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Badge } from './Badge'

describe('Badge', () => {
  it('renders content', () => {
    render(<Badge>Active</Badge>)
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('renders dot indicator when dot=true', () => {
    const { container } = render(<Badge variant="success" dot>OK</Badge>)
    const dot = container.querySelector('.rounded-full')
    expect(dot).not.toBeNull()
  })

  it('applies size styles', () => {
    const { container: sm } = render(<Badge size="sm">A</Badge>)
    const small = sm.querySelector('span')!
    expect(small.className).toContain('h-5')
  })
})
