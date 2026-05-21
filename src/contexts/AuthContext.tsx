import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import { api, ApiError } from '../api/client'

export interface AuthUser {
  id: string
  email: string
  emailVerified: boolean
  fullName: string | null
  avatarUrl: string | null
  oauthProvider: 'google' | null
  createdAt: number
}

interface AuthState {
  status: 'loading' | 'authenticated' | 'unauthenticated'
  user: AuthUser | null
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<
    | { ok: true }
    | { ok: true; requiresMfa: true; mfaToken: string }
    | { ok: false; error: string }
  >
  verifyMfa: (mfaToken: string, code: string) => Promise<{ ok: true; usedBackupCode?: boolean } | { ok: false; error: string }>
  register: (email: string, password: string, fullName?: string) => Promise<{ ok: true } | { ok: false; error: string; field?: string }>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthCtx = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: AuthUser }>('/api/auth/me')
      setState({ status: 'authenticated', user: data.user })
    } catch {
      setState({ status: 'unauthenticated', user: null })
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const login = useCallback(async (email: string, password: string) => {
    try {
      const data = await api<{ user?: AuthUser; requiresMfa?: boolean; mfaToken?: string }>('/api/auth/login', {
        method: 'POST', body: { email, password },
      })
      if (data.requiresMfa && data.mfaToken) {
        return { ok: true as const, requiresMfa: true as const, mfaToken: data.mfaToken }
      }
      if (data.user) {
        setState({ status: 'authenticated', user: data.user })
      }
      return { ok: true as const }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Anmeldung fehlgeschlagen'
      return { ok: false as const, error: msg }
    }
  }, [])

  const verifyMfa = useCallback(async (mfaToken: string, code: string) => {
    try {
      const data = await api<{ user: AuthUser; usedBackupCode?: boolean }>('/api/auth/login/mfa', {
        method: 'POST', body: { mfaToken, code },
      })
      setState({ status: 'authenticated', user: data.user })
      return { ok: true as const, usedBackupCode: data.usedBackupCode }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'MFA-Verifizierung fehlgeschlagen'
      return { ok: false as const, error: msg }
    }
  }, [])

  const register = useCallback(async (email: string, password: string, fullName?: string) => {
    try {
      const data = await api<{ user: AuthUser }>('/api/auth/register', {
        method: 'POST', body: { email, password, fullName },
      })
      setState({ status: 'authenticated', user: data.user })
      return { ok: true } as const
    } catch (err) {
      if (err instanceof ApiError && err.body && typeof err.body === 'object' && 'errors' in (err.body as Record<string, unknown>)) {
        const errors = (err.body as { errors?: Record<string, string> }).errors ?? {}
        const field = Object.keys(errors)[0]
        return { ok: false, error: errors[field] ?? err.message, field } as const
      }
      const msg = err instanceof ApiError ? err.message : 'Registrierung fehlgeschlagen'
      return { ok: false, error: msg } as const
    }
  }, [])

  const logout = useCallback(async () => {
    try { await api('/api/auth/logout', { method: 'POST' }) } catch { /* */ }
    setState({ status: 'unauthenticated', user: null })
  }, [])

  return (
    <AuthCtx.Provider value={{ ...state, login, verifyMfa, register, logout, refresh }}>
      {children}
    </AuthCtx.Provider>
  )
}

export function useAuth() {
  const v = useContext(AuthCtx)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}
