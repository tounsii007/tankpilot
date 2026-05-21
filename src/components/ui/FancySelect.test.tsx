import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FancySelect, type FancyOption } from './FancySelect'

type Code = 'a' | 'b' | 'c'

const OPTIONS: FancyOption<Code>[] = [
  { value: 'a', label: 'Alpha',   subLabel: 'Erste'  },
  { value: 'b', label: 'Beta',    subLabel: 'Zweite' },
  { value: 'c', label: 'Charlie', subLabel: 'Dritte' },
]

describe('FancySelect', () => {
  it('renders the trigger with current label', () => {
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} label="Pick" />)
    expect(screen.getByRole('combobox')).toBeInTheDocument()
    expect(screen.getByText('Pick')).toBeInTheDocument()
  })

  it('does not render the listbox until opened', () => {
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} />)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('opens listbox on click and shows ALL options (no clipping)', async () => {
    const user = userEvent.setup()
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(3)
    expect(options[0]).toHaveTextContent('Alpha')
    expect(options[1]).toHaveTextContent('Beta')
    expect(options[2]).toHaveTextContent('Charlie')
  })

  it('renders dropdown in a portal (outside the FancySelect DOM subtree)', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} />
    )
    await user.click(screen.getByRole('combobox'))
    // listbox should exist in the document …
    const listbox = screen.getByRole('listbox')
    expect(listbox).toBeInTheDocument()
    // … but should NOT be inside the original render container
    expect(container.contains(listbox)).toBe(false)
  })

  it('aria-selected reflects the current value', async () => {
    const user = userEvent.setup()
    render(<FancySelect<Code> value="b" onChange={() => {}} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    const options = screen.getAllByRole('option')
    expect(options[0]).toHaveAttribute('aria-selected', 'false')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    expect(options[2]).toHaveAttribute('aria-selected', 'false')
  })

  it('calls onChange with the selected value', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<FancySelect<Code> value="a" onChange={onChange} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: /Charlie/i }))
    expect(onChange).toHaveBeenCalledWith('c')
  })

  it('closes after selecting', async () => {
    const user = userEvent.setup()
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: /Beta/i }))
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument(), { timeout: 1000 })
  })

  it('closes on Escape', async () => {
    const user = userEvent.setup()
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument(), { timeout: 1000 })
  })

  it('renders icons inside trigger AND each option when provided', async () => {
    const optsWithIcon: FancyOption<Code>[] = OPTIONS.map(o => ({
      ...o,
      icon: <span data-testid={`icon-${o.value}`}>·</span>,
    }))
    const user = userEvent.setup()
    render(<FancySelect<Code> value="a" onChange={() => {}} options={optsWithIcon} />)
    // Icon in trigger (scope query to trigger to avoid clashing with dropdown)
    expect(within(screen.getByRole('combobox')).getByTestId('icon-a')).toBeInTheDocument()
    await user.click(screen.getByRole('combobox'))
    // After open: icon-a appears in BOTH trigger and dropdown (so use getAllByTestId)
    expect(screen.getAllByTestId('icon-a').length).toBeGreaterThanOrEqual(1)
    expect(within(screen.getByRole('listbox')).getByTestId('icon-b')).toBeInTheDocument()
    expect(within(screen.getByRole('listbox')).getByTestId('icon-c')).toBeInTheDocument()
  })

  it('shows hint below the trigger', () => {
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} hint="Choose wisely" />)
    expect(screen.getByText('Choose wisely')).toBeInTheDocument()
  })

  it('shows error instead of hint when both provided', () => {
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} hint="ok" error="bad" />)
    expect(screen.getByText('bad')).toBeInTheDocument()
    expect(screen.queryByText('ok')).not.toBeInTheDocument()
  })

  it('disabled state prevents opening', async () => {
    const user = userEvent.setup()
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} disabled />)
    await user.click(screen.getByRole('combobox'))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('opens via ArrowDown keyboard', async () => {
    const user = userEvent.setup()
    render(<FancySelect<Code> value="a" onChange={() => {}} options={OPTIONS} />)
    screen.getByRole('combobox').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('Enter selects highlighted option', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<FancySelect<Code> value="a" onChange={onChange} options={OPTIONS} />)
    screen.getByRole('combobox').focus()
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(onChange).toHaveBeenCalledWith('b')
  })
})
