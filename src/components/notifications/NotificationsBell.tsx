import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, Check, X, Inbox, ExternalLink } from 'lucide-react'
import { useNotifications, type Notification } from '../../contexts/NotificationsContext'
import { useAuth } from '../../contexts/AuthContext'
import { relativeTime } from '../../lib/userAgent'

export function NotificationsBell() {
  const { status } = useAuth()
  const { notifications, unreadCount, markRead, markAllRead, dismiss, refresh } = useNotifications()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [open])

  useEffect(() => { if (open) void refresh() }, [open, refresh])

  if (status !== 'authenticated') return null

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Benachrichtigungen"
        aria-haspopup="true"
        aria-expanded={open}
        className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
          open
            ? 'bg-[oklch(0.65_0.24_252/0.12)] text-[oklch(0.82_0.16_200)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[oklch(0.68_0.27_340)] px-1 text-[9px] font-bold text-white shadow-[0_0_8px_oklch(0.68_0.27_340/0.5)]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 z-50 mt-2 w-[26rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl glass-strong shadow-[0_24px_64px_-12px_oklch(0_0_0/0.5)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
              <p className="text-sm font-semibold text-[var(--text-primary)]">Benachrichtigungen</p>
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-[11px] font-medium text-[oklch(0.82_0.16_200)] hover:underline"
                >
                  Alle als gelesen
                </button>
              )}
            </div>

            {/* List */}
            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 && (
                <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                  <Inbox className="mb-2 h-8 w-8 text-[var(--text-disabled)]" />
                  <p className="text-sm font-medium text-[var(--text-secondary)]">Keine Benachrichtigungen</p>
                  <p className="mt-1 text-xs text-[var(--text-disabled)]">Du bist auf dem Laufenden.</p>
                </div>
              )}
              <AnimatePresence initial={false}>
                {notifications.map(n => (
                  <NotificationItem
                    key={n.id}
                    notification={n}
                    onRead={() => markRead(n.id)}
                    onDismiss={() => dismiss(n.id)}
                  />
                ))}
              </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-center">
              <Link
                to="/settings"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              >
                Einstellungen ↗
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const SEVERITY_STYLES: Record<Notification['severity'], { bg: string; fg: string; ring: string }> = {
  info:    { bg: 'oklch(0.65 0.24 252 / 0.12)', fg: 'oklch(0.82 0.16 200)', ring: 'oklch(0.65 0.24 252 / 0.3)' },
  success: { bg: 'oklch(0.74 0.18 155 / 0.12)', fg: 'oklch(0.74 0.18 155)', ring: 'oklch(0.74 0.18 155 / 0.3)' },
  warning: { bg: 'oklch(0.82 0.17 80 / 0.12)',  fg: 'oklch(0.82 0.17 80)',  ring: 'oklch(0.82 0.17 80 / 0.3)' },
  danger:  { bg: 'oklch(0.65 0.24 25 / 0.12)',  fg: 'oklch(0.65 0.24 25)',  ring: 'oklch(0.65 0.24 25 / 0.3)' },
}

function NotificationItem({
  notification, onRead, onDismiss,
}: {
  notification: Notification
  onRead: () => void
  onDismiss: () => void
}) {
  const styles = SEVERITY_STYLES[notification.severity]
  const handleClick = () => {
    if (!notification.read) onRead()
    if (notification.actionUrl) window.location.assign(notification.actionUrl)
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className={`relative border-b border-[var(--border-subtle)] last:border-0 transition-colors ${
        notification.read ? 'bg-transparent' : 'bg-[oklch(0.65_0.24_252/0.04)]'
      }`}
    >
      <button
        onClick={handleClick}
        className="w-full text-left px-4 py-3 hover:bg-[var(--border-subtle)] transition-colors"
      >
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-2 w-2 shrink-0 items-center justify-center"
          >
            {!notification.read && (
              <span
                className="block h-2 w-2 rounded-full"
                style={{ background: styles.fg, boxShadow: `0 0 8px ${styles.fg}` }}
              />
            )}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className={`text-sm ${notification.read ? 'text-[var(--text-secondary)]' : 'font-semibold text-[var(--text-primary)]'}`}>
                {notification.title}
              </p>
              <span
                className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider"
                style={{ background: styles.bg, color: styles.fg, border: `1px solid ${styles.ring}` }}
              >
                {notification.type.replace('_', ' ')}
              </span>
            </div>
            {notification.body && (
              <p className="mt-1 text-xs text-[var(--text-tertiary)] line-clamp-2">{notification.body}</p>
            )}
            <p className="mt-1.5 text-[10px] text-[var(--text-disabled)]">
              {relativeTime(notification.createdAt)}
            </p>
          </div>
          {notification.actionUrl && (
            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-[var(--text-disabled)]" />
          )}
        </div>
      </button>

      <div className="absolute right-2 top-2.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {!notification.read && (
          <button
            onClick={(e) => { e.stopPropagation(); onRead() }}
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--text-disabled)] hover:bg-[var(--bg-elev-3)] hover:text-[var(--text-primary)]"
            title="Als gelesen markieren"
          >
            <Check className="h-3 w-3" />
          </button>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onDismiss() }}
          className="flex h-6 w-6 items-center justify-center rounded text-[var(--text-disabled)] hover:bg-[var(--bg-elev-3)] hover:text-[var(--text-primary)]"
          title="Verwerfen"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </motion.div>
  )
}
