import { createContext, useContext, useEffect, useState, useCallback, useMemo, type ReactNode } from 'react'
import { api } from '../api/client'
import { useAuth } from './AuthContext'

export interface Notification {
  id: string
  type: string
  severity: 'info' | 'success' | 'warning' | 'danger'
  title: string
  body: string | null
  actionUrl: string | null
  read: boolean
  createdAt: number
}

interface NotificationsContextValue {
  notifications: Notification[]
  unreadCount: number
  loading: boolean
  refresh: () => Promise<void>
  markRead: (id: string) => Promise<void>
  markAllRead: () => Promise<void>
  dismiss: (id: string) => Promise<void>
}

const Ctx = createContext<NotificationsContextValue | null>(null)

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (status !== 'authenticated') {
      setNotifications([])
      setUnreadCount(0)
      setLoading(false)
      return
    }
    try {
      const data = await api<{ notifications: Notification[]; unreadCount: number }>('/api/notifications?limit=20')
      setNotifications(data.notifications)
      setUnreadCount(data.unreadCount)
    } catch {
      setNotifications([])
      setUnreadCount(0)
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => { void refresh() }, [refresh])

  // Poll every 60 s while authenticated and tab visible
  useEffect(() => {
    if (status !== 'authenticated') return
    let timer: ReturnType<typeof setInterval> | null = null
    const tick = () => { if (document.visibilityState === 'visible') void refresh() }
    timer = setInterval(tick, 60_000)
    return () => { if (timer) clearInterval(timer) }
  }, [status, refresh])

  const markRead = useCallback(async (id: string) => {
    setNotifications(list => list.map(n => n.id === id ? { ...n, read: true } : n))
    setUnreadCount(c => Math.max(0, c - 1))
    try { await api(`/api/notifications/${id}/read`, { method: 'POST' }) } catch { void refresh() }
  }, [refresh])

  const markAllRead = useCallback(async () => {
    setNotifications(list => list.map(n => ({ ...n, read: true })))
    setUnreadCount(0)
    try { await api(`/api/notifications/read-all`, { method: 'POST' }) } catch { void refresh() }
  }, [refresh])

  const dismiss = useCallback(async (id: string) => {
    setNotifications(list => list.filter(n => n.id !== id))
    try { await api(`/api/notifications/${id}`, { method: 'DELETE' }) } catch { void refresh() }
  }, [refresh])

  const value = useMemo(() => ({
    notifications, unreadCount, loading, refresh, markRead, markAllRead, dismiss,
  }), [notifications, unreadCount, loading, refresh, markRead, markAllRead, dismiss])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useNotifications() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useNotifications must be used inside <NotificationsProvider>')
  return v
}
