import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider, useTheme } from './ThemeContext'

function TestHarness() {
  const { theme, resolved, setTheme } = useTheme()
  return (
    <div>
      <p data-testid="theme">{theme}</p>
      <p data-testid="resolved">{resolved}</p>
      <button onClick={() => setTheme('dark')}>set-dark</button>
      <button onClick={() => setTheme('light')}>set-light</button>
      <button onClick={() => setTheme('system')}>set-system</button>
    </div>
  )
}

describe('ThemeContext', () => {
  it('starts in dark theme by default', () => {
    render(<ThemeProvider><TestHarness /></ThemeProvider>)
    expect(screen.getByTestId('theme')).toHaveTextContent('dark')
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark')
  })

  it('switches to light theme when set', async () => {
    const user = userEvent.setup()
    render(<ThemeProvider><TestHarness /></ThemeProvider>)
    await user.click(screen.getByText('set-light'))
    expect(screen.getByTestId('theme')).toHaveTextContent('light')
    expect(screen.getByTestId('resolved')).toHaveTextContent('light')
  })

  it('applies "light" CSS class on html element when light theme active', async () => {
    const user = userEvent.setup()
    render(<ThemeProvider><TestHarness /></ThemeProvider>)
    await user.click(screen.getByText('set-light'))
    expect(document.documentElement.classList.contains('light')).toBe(true)
    await user.click(screen.getByText('set-dark'))
    expect(document.documentElement.classList.contains('light')).toBe(false)
  })

  it('persists theme to localStorage', async () => {
    const user = userEvent.setup()
    render(<ThemeProvider><TestHarness /></ThemeProvider>)
    await user.click(screen.getByText('set-light'))
    expect(localStorage.getItem('tp-theme')).toBe('light')
    await user.click(screen.getByText('set-dark'))
    expect(localStorage.getItem('tp-theme')).toBe('dark')
  })

  it('restores theme from localStorage on mount', () => {
    localStorage.setItem('tp-theme', 'light')
    render(<ThemeProvider><TestHarness /></ThemeProvider>)
    expect(screen.getByTestId('theme')).toHaveTextContent('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
  })

  it('system theme resolves via prefers-color-scheme: dark match', async () => {
    const user = userEvent.setup()
    render(<ThemeProvider><TestHarness /></ThemeProvider>)
    await user.click(screen.getByText('set-system'))
    expect(screen.getByTestId('theme')).toHaveTextContent('system')
    // matchMedia mock returns matches:false for "prefers-color-scheme: dark"
    // → system does NOT prefer dark → resolves to "light"
    expect(screen.getByTestId('resolved')).toHaveTextContent('light')
  })
})
