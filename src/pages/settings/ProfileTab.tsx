/* Profile tab — rich form with dirty-tracking, validation, verification.
 * Loads /api/user/profile, supports avatar upload, address autocomplete,
 * and surfaces a profile-completion meter. */
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  User, Check, Phone, Mail, ShieldCheck, AlertCircle,
} from 'lucide-react'
import {
  Card, CardTitle, CardContent, Button, Input, Select, Badge, useToast, Spinner,
} from '../../components/ui'
import { useT } from '../../i18n/LocaleContext'
import { AvatarUpload } from '../../components/settings/AvatarUpload'
import { AddressAutocomplete } from '../../components/ui/AddressAutocomplete'
import { api, ApiError } from '../../api/client'
import { useAuth } from '../../contexts/AuthContext'

const FUEL_TYPES = ['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom']

interface ApiProfile {
  id: string
  email: string
  emailVerified: boolean
  fullName: string | null
  avatarUrl: string | null
  phone: string | null
  phoneVerified: boolean
  bio: string | null
  postal: string | null
  preferredFuel: string | null
  oauthProvider: 'google' | null
}

const EMPTY_FORM = {
  name: '', email: '', phone: '', bio: '', postal: '',
  fuel: 'E10', avatar: null as string | null,
  emailVerified: false, phoneVerified: false,
}

function profileToForm(p: ApiProfile): typeof EMPTY_FORM {
  return {
    name:    p.fullName ?? '',
    email:   p.email ?? '',
    phone:   p.phone ?? '',
    bio:     p.bio ?? '',
    postal:  p.postal ?? '',
    fuel:    p.preferredFuel ?? 'E10',
    avatar:  p.avatarUrl,
    emailVerified: p.emailVerified,
    phoneVerified: p.phoneVerified,
  }
}

export function ProfileTab() {
  const t = useT()
  const toast = useToast()
  const { refresh: refreshAuth } = useAuth()
  const [form, setForm] = useState(EMPTY_FORM)
  const [original, setOriginal] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const dirty = JSON.stringify(form) !== JSON.stringify(original)

  // Load profile from API on mount
  useEffect(() => {
    let cancelled = false
    api<{ profile: ApiProfile }>('/api/user/profile')
      .then(r => {
        if (cancelled) return
        const f = profileToForm(r.profile)
        setForm(f); setOriginal(f); setLoading(false)
      })
      .catch(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const update = <K extends keyof typeof form>(k: K, v: typeof form[K]) => {
    setForm(f => ({ ...f, [k]: v }))
    if (errors[k as string]) setErrors(e => { const { [k as string]: _, ...rest } = e; void _; return rest })
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = t('validation.required')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = t('validation.emailInvalid')
    if (form.phone && !/^[+\d\s()-]{6,}$/.test(form.phone)) e.phone = t('validation.phoneInvalid')
    if (form.bio.length > 160) e.bio = `${form.bio.length}/160`
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = async () => {
    if (!validate()) {
      toast.error(t('validation.fixFields'))
      return
    }
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        fullName: form.name,
        phone:    form.phone || null,
        bio:      form.bio || null,
        postal:   form.postal || null,
        preferredFuel: form.fuel,
        avatarUrl: form.avatar,
      }
      // Only send email if it actually changed
      if (form.email && form.email !== original.email) body.email = form.email

      const result = await api<{ profile: ApiProfile }>('/api/user/profile', {
        method: 'PATCH', body,
      })
      const next = profileToForm(result.profile)
      setForm(next); setOriginal(next)
      void refreshAuth()  // sync banner if email changed
      toast.success(t('settings.toastSaved'), t('settings.toastSavedDesc'))
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('toast.saveFailed')
      toast.error(t('toast.error'), msg)
    } finally {
      setSaving(false)
    }
  }

  const reset = () => { setForm(original); setErrors({}) }

  if (loading) {
    return (
      <Card padding="md">
        <div className="flex items-center justify-center py-12">
          <Spinner size="md" />
        </div>
      </Card>
    )
  }

  const completion = [
    form.name, form.email, form.phone, form.bio, form.postal, form.avatar,
  ].filter(Boolean).length
  const completionPct = Math.round((completion / 6) * 100)

  return (
    <div className="flex flex-col gap-5">
      {/* Identity card */}
      <Card padding="md">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <AvatarUpload
            name={form.name}
            src={form.avatar}
            onChange={(url) => update('avatar', url)}
          />
          <div className="flex-1">
            <p className="text-lg font-bold text-[var(--text-primary)]">{form.name}</p>
            <p className="text-xs text-[var(--text-tertiary)]">{t('settings.memberSince')}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {form.emailVerified
                ? <Badge variant="success" dot><ShieldCheck className="h-2.5 w-2.5 mr-0.5" />E-Mail verifiziert</Badge>
                : <Badge variant="warning" dot>E-Mail unbestätigt</Badge>}
              {form.phoneVerified
                ? <Badge variant="success" dot>Telefon verifiziert</Badge>
                : <Badge variant="warning" dot><AlertCircle className="h-2.5 w-2.5 mr-0.5" />Telefon unbestätigt</Badge>}
            </div>
          </div>

          <div className="w-full sm:w-44">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">Profil vollständig</span>
              <span className="text-xs font-bold tabular-nums text-[oklch(0.82_0.16_200)]">{completionPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elev-3)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${completionPct}%` }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)]"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Personal data */}
      <Card padding="md">
        <CardTitle>{t('settings.personalData')}</CardTitle>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label={t('auth.fullName')} leftIcon={<User />} value={form.name} onChange={e => update('name', e.target.value)} error={errors.name} />
              <Input label={t('auth.email')} type="email" leftIcon={<Mail />} value={form.email} onChange={e => update('email', e.target.value)} error={errors.email}
                rightIcon={form.emailVerified ? <ShieldCheck className="text-[oklch(0.74_0.18_155)]" /> : undefined}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Telefon (optional)" leftIcon={<Phone />} value={form.phone} onChange={e => update('phone', e.target.value)} error={errors.phone}
                hint={!form.phoneVerified && form.phone ? 'Bestätigungs-SMS ausstehend' : undefined}
              />
              <AddressAutocomplete
                label={t('settings.homePostal')}
                placeholder="80331 München"
                value={form.postal}
                onChange={(v) => update('postal', v)}
                onResolve={(r) => {
                  // Use the most specific address line we have: "PLZ Stadt"
                  // (matches the field's existing semantics — "Heimatort / PLZ")
                  const postal = r.address.postal ?? ''
                  const city   = r.address.city ?? ''
                  const next   = [postal, city].filter(Boolean).join(' ').trim() || r.label
                  update('postal', next)
                }}
                countryCodes="de,at,ch"
                autoComplete="postal-code"
              />
            </div>
            <Input
              label={t('settings.bioLabel')}
              value={form.bio}
              onChange={e => update('bio', e.target.value)}
              error={errors.bio}
              hint={!errors.bio ? `${form.bio.length}/160 Zeichen` : undefined}
              maxLength={200}
            />
            <Select label={t('settings.preferredFuel')} value={form.fuel} onChange={e => update('fuel', e.target.value)}>
              {FUEL_TYPES.map(f => <option key={f}>{f}</option>)}
            </Select>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <div className="text-xs text-[var(--text-tertiary)]">
                {dirty ? (
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.82_0.17_80)] animate-pulse" />
                    Ungespeicherte Änderungen
                  </span>
                ) : (
                  <span className="text-[var(--text-disabled)]">Alle Änderungen gespeichert</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" disabled={!dirty || saving} onClick={reset}>Zurücksetzen</Button>
                <Button variant="primary" loading={saving} disabled={!dirty} icon={!saving ? <Check /> : undefined} onClick={save}>
                  {t('common.save')}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
