import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LanguageSelect } from './LanguageSelect'
import type { Locale } from '../../i18n/LocaleContext'

const OPTIONS = [
  { value: 'de' as Locale, label: 'Deutsch (Germany)', native: 'Deutsch' },
  { value: 'en' as Locale, label: 'English (UK)',     native: 'English' },
  { value: 'fr' as Locale, label: 'Français (FR)',    native: 'Français' },
]

describe('LanguageSelect', () => {
  it('shows current language and flag in the trigger button', () => {
    render(<LanguageSelect value="de" onChange={() => {}} options={OPTIONS} />)
    const trigger = screen.getByRole('combobox')
    expect(within(trigger).getByText('Deutsch')).toBeInTheDocument()
    expect(within(trigger).getByRole('img')).toHaveAccessibleName('Deutsch')
  })

  it('opens the dropdown on click', async () => {
    const user = userEvent.setup()
    render(<LanguageSelect value="de" onChange={() => {}} options={OPTIONS} />)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('shows all options inside the dropdown', async () => {
    const user = userEvent.setup()
    render(<LanguageSelect value="de" onChange={() => {}} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(3)
    expect(options[0]).toHaveTextContent('Deutsch')
    expect(options[1]).toHaveTextContent('English')
    expect(options[2]).toHaveTextContent('Français')
  })

  it('marks the active option with aria-selected="true"', async () => {
    const user = userEvent.setup()
    render(<LanguageSelect value="en" onChange={() => {}} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    const options = screen.getAllByRole('option')
    expect(options[0]).toHaveAttribute('aria-selected', 'false')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    expect(options[2]).toHaveAttribute('aria-selected', 'false')
  })

  it('calls onChange with the selected locale', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<LanguageSelect value="de" onChange={onChange} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: /Français/i }))
    expect(onChange).toHaveBeenCalledWith('fr')
  })

  it('closes the dropdown after selecting an option', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<LanguageSelect value="de" onChange={onChange} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /English/i }))
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    }, { timeout: 1000 })
  })

  it('closes on Escape', async () => {
    const user = userEvent.setup()
    render(<LanguageSelect value="de" onChange={() => {}} options={OPTIONS} />)
    await user.click(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    }, { timeout: 1000 })
  })

  it('renders an optional label above the trigger', () => {
    render(<LanguageSelect value="de" onChange={() => {}} options={OPTIONS} label="Sprache" />)
    expect(screen.getByText('Sprache')).toBeInTheDocument()
  })
})
