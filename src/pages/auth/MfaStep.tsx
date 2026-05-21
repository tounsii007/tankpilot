// MFA challenge step shown on LoginPage when login returns requiresMfa.
// Pure presentational: receives state + handlers via props, no API calls.

import { Button } from '../../components/ui'

interface MfaStepProps {
  mfaCode: string
  setMfaCode: (code: string) => void
  mfaError: string | null
  mfaLoading: boolean
  onSubmit: (e: React.FormEvent) => void
  onCancel: () => void
}

export function MfaStep({ mfaCode, setMfaCode, mfaError, mfaLoading, onSubmit, onCancel }: MfaStepProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <p className="font-semibold text-[var(--text-primary)]">Zwei-Faktor-Code</p>
        <p className="mt-1 text-xs text-[var(--text-tertiary)]">
          Gib den 6-stelligen Code aus deiner Authenticator-App oder einen Backup-Code ein.
        </p>
      </div>
      <input
        type="text"
        inputMode="text"
        value={mfaCode}
        onChange={e => { setMfaCode(e.target.value) }}
        placeholder="123456 oder abcde-12345"
        maxLength={20}
        autoFocus
        className="h-12 w-full rounded-xl border border-[var(--border-default)] glass px-4 text-center font-mono text-xl tabular-nums tracking-[0.3em] text-[var(--text-primary)] outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
      />
      {mfaError && (
        <div className="rounded-xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.08)] px-3 py-2 text-xs text-[oklch(0.65_0.24_25)]">
          {mfaError}
        </div>
      )}
      <Button type="submit" variant="primary" size="lg" fullWidth loading={mfaLoading}>
        Bestätigen
      </Button>
      <button
        type="button"
        onClick={onCancel}
        className="text-center text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
      >
        Zurück zur Anmeldung
      </button>
    </form>
  )
}
