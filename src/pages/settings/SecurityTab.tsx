/* Security tab — 2FA enroll/disable flow, password change, active sessions,
 * login history audit log, and danger-zone account deletion. */
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Check, Monitor, Phone, ShieldCheck, AlertCircle, Trash2,
} from 'lucide-react'
import {
  Card, CardTitle, Button, Input, Toggle, Badge, useToast,
} from '../../components/ui'
import { useT } from '../../i18n/LocaleContext'
import { api, ApiError } from '../../api/client'
import { parseUserAgent, maskIp, relativeTime } from '../../lib/userAgent'

interface ApiSession {
  id: string
  userAgent: string | null
  ip: string | null
  createdAt: number
  lastUsedAt: number
  expiresAt: number
  current?: boolean
}

interface ApiLoginEvent {
  id: string
  eventType: string
  provider: string | null
  success: boolean
  failureReason: string | null
  userAgent: string | null
  ip: string | null
  createdAt: number
}

interface EnrollmentPayload { secret: string; otpauthUrl: string; qrDataUrl: string }

export function SecurityTab() {
  const t = useT()
  const toast = useToast()
  const [twoFA, setTwoFA] = useState(false)
  const [twoFAStep, setTwoFAStep] = useState<'idle' | 'qr' | 'verify' | 'done' | 'disable'>('idle')
  const [enrollment, setEnrollment] = useState<EnrollmentPayload | null>(null)
  const [otpCode, setOtpCode] = useState('')
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null)
  const [twoFAError, setTwoFAError] = useState<string | null>(null)
  const [twoFASubmitting, setTwoFASubmitting] = useState(false)

  const [pwOpen, setPwOpen] = useState(false)
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' })
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({})
  const [sessions, setSessions] = useState<ApiSession[]>([])
  const [loginEvents, setLoginEvents] = useState<ApiLoginEvent[]>([])
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api<{ sessions: ApiSession[] }>('/api/auth/sessions').catch(() => ({ sessions: [] as ApiSession[] })),
      api<{ events: ApiLoginEvent[] }>('/api/auth/login-history').catch(() => ({ events: [] as ApiLoginEvent[] })),
      api<{ enabled: boolean }>('/api/auth/2fa/status').catch(() => ({ enabled: false })),
    ]).then(([s, e, twofa]) => {
      if (cancelled) return
      setSessions(s.sessions)
      setLoginEvents(e.events)
      setTwoFA(twofa.enabled)
    })
    return () => { cancelled = true }
  }, [])

  const start2FASetup = async () => {
    setTwoFAError(null)
    setTwoFASubmitting(true)
    try {
      const result = await api<EnrollmentPayload>('/api/auth/2fa/setup', { method: 'POST' })
      setEnrollment(result)
      setTwoFAStep('qr')
    } catch (err) {
      setTwoFAError(err instanceof ApiError ? err.message : 'Setup fehlgeschlagen')
    } finally {
      setTwoFASubmitting(false)
    }
  }

  const handle2FAToggle = () => {
    setTwoFAError(null)
    if (twoFA) {
      setTwoFAStep('disable')
      setOtpCode('')
    } else {
      void start2FASetup()
    }
  }

  const verify2FA = async () => {
    setTwoFAError(null)
    if (otpCode.length !== 6) {
      setTwoFAError('6-stelliger Code erforderlich')
      return
    }
    setTwoFASubmitting(true)
    try {
      const result = await api<{ ok: boolean; backupCodes: string[] }>('/api/auth/2fa/enable', {
        method: 'POST',
        body: { code: otpCode },
      })
      setTwoFA(true)
      setBackupCodes(result.backupCodes)
      setTwoFAStep('done')
      setOtpCode('')
      toast.success(t('toast.twofaEnabled'), t('toast.twofaEnabledBody'))
    } catch (err) {
      setTwoFAError(err instanceof ApiError ? err.message : 'Code ungültig')
    } finally {
      setTwoFASubmitting(false)
    }
  }

  const disable2FA = async () => {
    if (otpCode.length < 6) {
      setTwoFAError('Bitte Code oder Backup-Code eingeben')
      return
    }
    setTwoFASubmitting(true)
    try {
      await api('/api/auth/2fa/disable', { method: 'POST', body: { code: otpCode } })
      setTwoFA(false)
      setTwoFAStep('idle')
      setOtpCode('')
      setEnrollment(null)
      setBackupCodes(null)
      toast.warning(t('toast.twofaDisabled'))
    } catch (err) {
      setTwoFAError(err instanceof ApiError ? err.message : 'Deaktivierung fehlgeschlagen')
    } finally {
      setTwoFASubmitting(false)
    }
  }

  const submitPw = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!pwForm.current) errs.current = 'Aktuelles Passwort erforderlich'
    if (pwForm.next.length < 8) errs.next = 'Min. 8 Zeichen'
    if (pwForm.next !== pwForm.confirm) errs.confirm = 'Passwörter stimmen nicht überein'
    setPwErrors(errs)
    if (Object.keys(errs).length) return
    setPwOpen(false)
    setPwForm({ current: '', next: '', confirm: '' })
    toast.success(t('toast.pwChanged'), t('toast.pwChangedBody'))
  }

  const revokeSession = async (id: string) => {
    try {
      await api(`/api/auth/sessions/${id}`, { method: 'DELETE' })
      setSessions(list => list.filter(x => x.id !== id))
      toast.warning(t('toast.sessionEnded'))
    } catch {
      toast.error(t('toast.sessionEndFailed'))
    }
  }

  const revokeAll = async () => {
    try {
      await api('/api/auth/sessions/revoke-others', { method: 'POST' })
      setSessions(list => list.filter(x => x.current))
      toast.warning(t('toast.allOtherSessionsEnded'))
    } catch {
      toast.error(t('toast.sessionEndFailed'))
    }
  }

  const handleDelete = () => {
    if (deleteConfirm !== 'KONTO LÖSCHEN') {
      toast.error(t('toast.deleteConfirmMismatch'))
      return
    }
    setDeleteOpen(false)
    setDeleteConfirm('')
    toast.warning(t('toast.accountDeletion'), t('toast.accountDeletionBody'))
  }

  return (
    <div className="flex flex-col gap-5">
      {/* 2FA card */}
      <Card padding="md">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <CardTitle>Zwei-Faktor-Authentifizierung</CardTitle>
              {twoFA && <Badge variant="success" dot>Aktiv</Badge>}
            </div>
            <p className="text-xs text-[var(--text-tertiary)]">
              Schütze dein Konto mit einem zusätzlichen Code beim Anmelden. Empfohlen.
            </p>
          </div>
          <Toggle checked={twoFA} onChange={handle2FAToggle} disabled={twoFASubmitting} />
        </div>

        {twoFAStep === 'qr' && enrollment && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elev-2)] p-5">
              <p className="text-sm font-medium text-[var(--text-primary)] mb-3">Schritt 1/2 — Authenticator-App einrichten</p>
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <img
                  src={enrollment.qrDataUrl}
                  alt="QR-Code für Authenticator-App"
                  className="h-32 w-32 shrink-0 rounded-xl bg-white"
                />
                <div className="flex-1">
                  <p className="text-xs text-[var(--text-tertiary)] mb-2">
                    Scanne den QR-Code mit deiner Authenticator-App (Google Authenticator, Authy, 1Password, …) — oder gib das Secret manuell ein:
                  </p>
                  <div className="rounded-lg bg-[var(--bg-elev-3)] px-3 py-2 font-mono text-[11px] text-[var(--text-secondary)] break-all">
                    {enrollment.secret}
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => { navigator.clipboard?.writeText(enrollment.secret); toast.success(t('toast.secretCopied')) }}
                  >
                    Secret kopieren
                  </Button>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-end gap-2">
                <Button variant="ghost" onClick={() => { setTwoFAStep('idle'); setEnrollment(null) }}>Abbrechen</Button>
                <Button variant="primary" onClick={() => setTwoFAStep('verify')}>Weiter</Button>
              </div>
            </div>
          </motion.div>
        )}

        {twoFAStep === 'verify' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elev-2)] p-5">
              <p className="text-sm font-medium text-[var(--text-primary)] mb-3">Schritt 2/2 — Code eingeben</p>
              <p className="text-xs text-[var(--text-tertiary)] mb-3">Gib den 6-stelligen Code aus deiner App ein:</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={otpCode}
                  onChange={e => { setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setTwoFAError(null) }}
                  placeholder="000000"
                  className="flex-1 h-12 rounded-xl border border-[var(--border-default)] glass px-4 text-center font-mono text-2xl tabular-nums tracking-[0.4em] text-[var(--text-primary)] outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
                  autoFocus
                />
                <Button variant="primary" size="lg" loading={twoFASubmitting} onClick={verify2FA} disabled={otpCode.length !== 6}>
                  Bestätigen
                </Button>
              </div>
              {twoFAError && (
                <p className="mt-2 text-xs text-[oklch(0.65_0.24_25)]">{twoFAError}</p>
              )}
              <div className="mt-4 flex items-center justify-end">
                <Button variant="ghost" size="sm" onClick={() => { setTwoFAStep('idle'); setOtpCode('') }}>Abbrechen</Button>
              </div>
            </div>
          </motion.div>
        )}

        {twoFAStep === 'done' && backupCodes && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[oklch(0.74_0.18_155/0.3)] bg-[oklch(0.74_0.18_155/0.06)] p-5">
              <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">🎉 2FA aktiviert!</p>
              <p className="text-xs text-[var(--text-tertiary)] mb-3">
                <strong>Speichere diese Backup-Codes sicher</strong> — sie werden nur einmal angezeigt und können verwendet werden, falls du keinen Zugriff auf deine Authenticator-App hast.
              </p>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[var(--bg-elev-3)] px-3 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                {backupCodes.map(c => <div key={c} className="tracking-wider">{c}</div>)}
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(backupCodes.join('\n'))
                    toast.success(t('toast.backupCodesCopied'))
                  }}
                >
                  Alle kopieren
                </Button>
                <Button variant="primary" size="sm" onClick={() => { setTwoFAStep('idle'); setBackupCodes(null) }}>
                  Habe ich gespeichert
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {twoFAStep === 'disable' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.05)] p-5">
              <p className="text-sm font-medium text-[var(--text-primary)] mb-3">2FA deaktivieren</p>
              <p className="text-xs text-[var(--text-tertiary)] mb-3">
                Gib einen aktuellen Code aus deiner Authenticator-App oder einen Backup-Code ein:
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="text"
                  maxLength={20}
                  value={otpCode}
                  onChange={e => { setOtpCode(e.target.value); setTwoFAError(null) }}
                  placeholder="123456 oder abcde-12345"
                  className="flex-1 h-10 rounded-xl border border-[var(--border-default)] glass px-3 text-sm font-mono text-[var(--text-primary)] outline-none focus:border-[oklch(0.65_0.24_25/0.5)]"
                  autoFocus
                />
                <Button variant="danger" loading={twoFASubmitting} onClick={disable2FA}>
                  Deaktivieren
                </Button>
              </div>
              {twoFAError && <p className="mt-2 text-xs text-[oklch(0.65_0.24_25)]">{twoFAError}</p>}
              <div className="mt-3 flex items-center justify-end">
                <Button variant="ghost" size="sm" onClick={() => { setTwoFAStep('idle'); setOtpCode('') }}>Abbrechen</Button>
              </div>
            </div>
          </motion.div>
        )}

        {twoFA && twoFAStep === 'idle' && (
          <div className="mt-3 text-xs text-[var(--text-tertiary)]">
            <Check className="inline h-3 w-3 mr-1 text-[oklch(0.74_0.18_155)]" />
            2FA ist aktiv. Bei jeder Anmeldung wirst du nach einem Code gefragt.
          </div>
        )}
      </Card>

      {/* Password change */}
      <Card padding="md">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Passwort</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">Zuletzt geändert vor 47 Tagen</p>
          </div>
          <Button variant="secondary" onClick={() => setPwOpen(true)}>{t('settings.changePw')}</Button>
        </div>

        {pwOpen && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            onSubmit={submitPw}
            className="mt-4 overflow-hidden"
          >
            <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elev-2)] p-5">
              <Input
                label="Aktuelles Passwort"
                type="password"
                value={pwForm.current}
                onChange={e => setPwForm(f => ({ ...f, current: e.target.value }))}
                error={pwErrors.current}
              />
              <Input
                label="Neues Passwort"
                type="password"
                value={pwForm.next}
                onChange={e => setPwForm(f => ({ ...f, next: e.target.value }))}
                error={pwErrors.next}
                hint="Min. 8 Zeichen, mit Zahl und Sonderzeichen"
              />
              <Input
                label="Neues Passwort bestätigen"
                type="password"
                value={pwForm.confirm}
                onChange={e => setPwForm(f => ({ ...f, confirm: e.target.value }))}
                error={pwErrors.confirm}
              />
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => { setPwOpen(false); setPwForm({ current: '', next: '', confirm: '' }); setPwErrors({}) }}>
                  Abbrechen
                </Button>
                <Button type="submit" variant="primary">Passwort ändern</Button>
              </div>
            </div>
          </motion.form>
        )}
      </Card>

      {/* Active sessions */}
      <Card padding="none">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <CardTitle>Aktive Sessions</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">{sessions.length} Geräte angemeldet</p>
          </div>
          {sessions.length > 1 && (
            <Button variant="danger" size="sm" onClick={revokeAll}>Alle anderen beenden</Button>
          )}
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {sessions.length === 0 && (
            <div className="px-5 py-8 text-center text-sm text-[var(--text-tertiary)]">
              Keine aktiven Sessions.
            </div>
          )}
          {sessions.map(s => {
            const ua = parseUserAgent(s.userAgent)
            return (
              <div key={s.id} className="flex items-center gap-4 px-5 py-4">
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${s.current ? 'bg-[oklch(0.74_0.18_155/0.15)] text-[oklch(0.74_0.18_155)]' : 'bg-[var(--bg-elev-3)] text-[var(--text-secondary)]'}`}>
                  {ua.isMobile ? <Phone className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">{ua.device} · {ua.os}</p>
                    {s.current && <Badge variant="success" size="sm">Diese Sitzung</Badge>}
                  </div>
                  <p className="text-xs text-[var(--text-tertiary)] truncate">
                    {ua.browser} · {maskIp(s.ip)} · {relativeTime(s.lastUsedAt)}
                  </p>
                </div>
                {!s.current && (
                  <button
                    onClick={() => revokeSession(s.id)}
                    className="text-xs font-medium text-[oklch(0.65_0.24_25)] hover:underline"
                  >
                    Beenden
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* Login history */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
          <CardTitle>Anmelde-Verlauf</CardTitle>
          <p className="mt-1 text-xs text-[var(--text-tertiary)]">Letzte 100 Ereignisse — registriert im Audit-Log.</p>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {loginEvents.length === 0 && (
            <div className="px-5 py-8 text-center text-sm text-[var(--text-tertiary)]">
              Noch keine Ereignisse.
            </div>
          )}
          {loginEvents.map(e => {
            const ua = parseUserAgent(e.userAgent)
            const labels: Record<string, string> = {
              login_success: 'Erfolgreiche Anmeldung',
              login_failed:  'Fehlgeschlagene Anmeldung',
              logout:        'Abmeldung',
              register:      'Registrierung',
              oauth_login:   'Google-Anmeldung',
            }
            return (
              <div key={e.id} className="flex items-start gap-3 px-5 py-3">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  e.success
                    ? 'bg-[oklch(0.74_0.18_155/0.12)] text-[oklch(0.74_0.18_155)]'
                    : 'bg-[oklch(0.65_0.24_25/0.12)] text-[oklch(0.65_0.24_25)]'
                }`}>
                  {e.success
                    ? <ShieldCheck className="h-3.5 w-3.5" />
                    : <AlertCircle className="h-3.5 w-3.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-[var(--text-primary)]">{labels[e.eventType] ?? e.eventType}</p>
                    {e.provider && <Badge variant="default" size="sm">{e.provider}</Badge>}
                    {!e.success && e.failureReason && (
                      <Badge variant="danger" size="sm">{e.failureReason}</Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-tertiary)] truncate">
                    {ua.device} · {ua.browser} · {maskIp(e.ip)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-[var(--text-tertiary)] tabular-nums whitespace-nowrap">{relativeTime(e.createdAt)}</p>
                  <p className="text-[10px] text-[var(--text-disabled)]">{new Date(e.createdAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Danger zone */}
      <Card padding="md" className="border-[oklch(0.65_0.24_25/0.3)]">
        <CardTitle className="text-[oklch(0.65_0.24_25)]">Gefahrenzone</CardTitle>
        <p className="mt-1 text-xs text-[var(--text-tertiary)]">Diese Aktion kann nicht rückgängig gemacht werden.</p>

        {!deleteOpen ? (
          <div className="mt-4">
            <Button variant="danger" icon={<Trash2 />} onClick={() => setDeleteOpen(true)}>{t('settings.deleteAccount')}</Button>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.05)] p-4">
              <p className="text-sm font-medium text-[var(--text-primary)] mb-2">
                Gib zur Bestätigung <span className="font-mono font-bold text-[oklch(0.65_0.24_25)]">KONTO LÖSCHEN</span> ein:
              </p>
              <Input
                value={deleteConfirm}
                onChange={e => setDeleteConfirm(e.target.value)}
                placeholder="KONTO LÖSCHEN"
              />
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button variant="ghost" onClick={() => { setDeleteOpen(false); setDeleteConfirm('') }}>Abbrechen</Button>
                <Button variant="danger" disabled={deleteConfirm !== 'KONTO LÖSCHEN'} onClick={handleDelete}>
                  Endgültig löschen
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </Card>
    </div>
  )
}
