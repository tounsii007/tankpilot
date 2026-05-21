import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AvatarUpload } from './AvatarUpload'

describe('AvatarUpload', () => {
  it('shows initial letter when no src provided', () => {
    render(<AvatarUpload name="Max" src={null} onChange={() => {}} />)
    expect(screen.getByText('M')).toBeInTheDocument()
  })

  it('shows ? when name is empty', () => {
    render(<AvatarUpload name="" src={null} onChange={() => {}} />)
    expect(screen.getByText('?')).toBeInTheDocument()
  })

  it('renders an image when src is provided', () => {
    render(<AvatarUpload name="Max" src="data:image/png;base64,abc" onChange={() => {}} />)
    const img = screen.getByAltText('Max')
    expect(img).toBeInTheDocument()
    expect(img.tagName).toBe('IMG')
  })

  it('shows remove button when an image is present', () => {
    render(<AvatarUpload name="Max" src="data:image/png;base64,abc" onChange={() => {}} />)
    expect(screen.getByLabelText('Avatar entfernen')).toBeInTheDocument()
  })

  it('does not show remove button when no image', () => {
    render(<AvatarUpload name="Max" src={null} onChange={() => {}} />)
    expect(screen.queryByLabelText('Avatar entfernen')).not.toBeInTheDocument()
  })

  it('calls onChange(null) when remove button clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<AvatarUpload name="Max" src="data:image/png;base64,abc" onChange={onChange} />)
    await user.click(screen.getByLabelText('Avatar entfernen'))
    expect(onChange).toHaveBeenCalledWith(null)
  })
})
