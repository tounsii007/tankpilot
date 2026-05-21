import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'

interface ErrorBoundaryProps {
  children: ReactNode
  /** Reset key — when this changes, the boundary resets. Typically the route pathname. */
  resetKey?: string
  /** Custom fallback renderer. */
  fallback?: (error: Error, reset: () => void) => ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.error('[ErrorBoundary]', error, info.componentStack)
    }
    // In production this would send to Sentry / etc.
  }

  componentDidUpdate(prev: ErrorBoundaryProps) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null })
    }
  }

  reset = () => this.setState({ error: null })

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback(this.state.error, this.reset)
      return <DefaultFallback error={this.state.error} reset={this.reset} />
    }
    return this.props.children
  }
}

function DefaultFallback({ error, reset }: { error: Error; reset: () => void }) {
  const goHome = () => { window.location.assign('/') }
  const reload = () => { window.location.reload() }
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[oklch(0.65_0.24_25/0.15)] text-[oklch(0.65_0.24_25)]">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Etwas ist schiefgegangen</h1>
        <p className="mt-2 text-sm text-[var(--text-tertiary)]">
          Diese Seite konnte nicht geladen werden. Versuche es bitte erneut oder gehe zurück zur Startseite.
        </p>

        {import.meta.env.DEV && (
          <details className="mt-4 rounded-xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.06)] px-4 py-3 text-left text-xs">
            <summary className="cursor-pointer font-semibold text-[oklch(0.65_0.24_25)]">Debug-Info (nur Dev)</summary>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-[10px] text-[var(--text-secondary)]">
              {error.message}
              {error.stack && '\n\n' + error.stack.split('\n').slice(0, 5).join('\n')}
            </pre>
          </details>
        )}

        <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
          <button
            onClick={() => { reset(); reload() }}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] px-5 text-sm font-semibold text-white shadow-[0_0_24px_oklch(0.65_0.24_252/0.4)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Neu laden
          </button>
          <button
            onClick={goHome}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border-default)] glass px-5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Home className="h-3.5 w-3.5" />
            Zur Startseite
          </button>
        </div>
      </div>
    </main>
  )
}
