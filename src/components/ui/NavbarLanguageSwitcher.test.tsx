import { describe, it, expect } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NavbarLanguageSwitcher } from './NavbarLanguageSwitcher'
import { LocaleProvider } from '../../i18n/LocaleContext'

const renderSwitcher = () =>
  render(
    <LocaleProvider>
      <NavbarLanguageSwitcher />
    </LocaleProvider>
  )

describe('NavbarLanguageSwitcher', () => {
  it('shows the current locale code', () => {
    localStorage.setItem('tp-locale', 'de')
    renderSwitcher()
    expect(screen.getByRole('button', { name: /Sprache/i })).toBeInTheDocument()
  })

  it('opens dropdown on click', async () => {
    const user = userEvent.setup()
    renderSwitcher()
    await user.click(screen.getByRole('button'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('shows all 3 language options', async () => {
    const user = userEvent.setup()
    renderSwitcher()
    await user.click(screen.getByRole('button'))
    expect(screen.getAllByRole('option')).toHaveLength(3)
  })

  it('switches locale on option click', async () => {
    const user = userEvent.setup()
    renderSwitcher()
    await user.click(screen.getByRole('button'))
    await user.click(screen.getByRole('option', { name: /Français/i }))
    await waitFor(() => {
      expect(localStorage.getItem('tp-locale')).toBe('fr')
    })
  })
})
