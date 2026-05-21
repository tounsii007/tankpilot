import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VehicleEditModal, type Vehicle } from './VehicleEditModal'

const mockVehicle: Vehicle = {
  id: 'v1', icon: '🚗', name: 'Test Car', brand: 'VW', model: 'Golf', year: 2022,
  plate: 'M-XX 1', fuel: 'E10', tankSize: 50, avgConsumption: 6.5, color: '#1f2937',
}

describe('VehicleEditModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <VehicleEditModal open={false} onClose={() => {}} onSave={() => {}} />
    )
    expect(container.querySelector('form')).toBeNull()
  })

  it('renders the form when open', () => {
    render(<VehicleEditModal open onClose={() => {}} onSave={() => {}} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('pre-fills form when editing an existing vehicle', () => {
    render(<VehicleEditModal open onClose={() => {}} onSave={() => {}} vehicle={mockVehicle} />)
    const nameInput = screen.getByDisplayValue('Test Car') as HTMLInputElement
    expect(nameInput).toBeInTheDocument()
    expect(screen.getByDisplayValue('Golf')).toBeInTheDocument()
    expect(screen.getByDisplayValue('M-XX 1')).toBeInTheDocument()
  })

  it('blocks submission when required fields are empty', async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(<VehicleEditModal open onClose={() => {}} onSave={onSave} />)
    await user.click(screen.getByRole('button', { name: /Hinzufügen/i }))
    expect(onSave).not.toHaveBeenCalled()
  })

  it('calls onSave with the edited vehicle on submit', async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(<VehicleEditModal open onClose={() => {}} onSave={onSave} vehicle={mockVehicle} />)
    await user.click(screen.getByRole('button', { name: /Speichern/i }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0].name).toBe('Test Car')
  })

  it('calls onDelete when delete button clicked (edit mode only)', async () => {
    const onDelete = vi.fn()
    const user = userEvent.setup()
    render(
      <VehicleEditModal
        open
        onClose={() => {}}
        onSave={() => {}}
        onDelete={onDelete}
        vehicle={mockVehicle}
      />
    )
    await user.click(screen.getByRole('button', { name: /Löschen/i }))
    expect(onDelete).toHaveBeenCalledWith('v1')
  })

  it('does not show delete button when adding new vehicle', () => {
    render(<VehicleEditModal open onClose={() => {}} onSave={() => {}} onDelete={() => {}} />)
    expect(screen.queryByRole('button', { name: /Löschen/i })).not.toBeInTheDocument()
  })
})
