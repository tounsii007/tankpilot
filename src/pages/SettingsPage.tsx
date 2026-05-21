import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  User, Bell, Shield, Palette, Car, Globe, CreditCard, LogOut, ChevronRight,
} from 'lucide-react'
import { Card, useToast } from '../components/ui'
import { useNavigate } from 'react-router-dom'
import { useT } from '../i18n/LocaleContext'
import { useAuth } from '../contexts/AuthContext'
import { ProfileTab } from './settings/ProfileTab'
import { VehiclesTab } from './settings/VehiclesTab'
import { AlertsTab } from './settings/AlertsTab'
import { AppearanceTab } from './settings/AppearanceTab'
import { LanguageTab } from './settings/LanguageTab'
import { SecurityTab } from './settings/SecurityTab'
import { BillingTab } from './settings/BillingTab'

export default function SettingsPage() {
  const t = useT()
  const toast = useToast()
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [activeSection, setActiveSection] = useState('profile')

  const handleLogout = async () => {
    await logout()
    toast.success(t('toast.signedOut'))
    navigate('/login')
  }

  const SIDEBAR_ITEMS = [
    { id: 'profile',     icon: User,       label: t('settings.profile') },
    { id: 'vehicles',    icon: Car,        label: t('settings.vehicles') },
    { id: 'alerts',      icon: Bell,       label: t('settings.alerts') },
    { id: 'appearance',  icon: Palette,    label: t('settings.appearance') },
    { id: 'security',    icon: Shield,     label: t('settings.security') },
    { id: 'billing',     icon: CreditCard, label: t('settings.billing') },
    { id: 'language',    icon: Globe,      label: t('settings.language') },
  ]

  const CONTENT: Record<string, React.ReactNode> = {
    profile:    <ProfileTab />,
    vehicles:   <VehiclesTab />,
    alerts:     <AlertsTab />,
    appearance: <AppearanceTab />,
    security:   <SecurityTab />,
    billing:    <BillingTab />,
    language:   <LanguageTab />,
  }

  return (
    <main className="min-h-screen pt-20 pb-20 md:pb-0">
      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('settings.title')}</h1>
          <p className="mt-1 text-sm text-[var(--text-tertiary)]">{t('settings.subtitle')}</p>
        </div>

        <div className="flex flex-col gap-5 lg:flex-row">
          {/* Sidebar */}
          <aside className="w-full shrink-0 lg:w-56">
            <nav className="flex flex-col gap-0.5">
              {SIDEBAR_ITEMS.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveSection(id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all text-left ${
                    activeSection === id
                      ? 'bg-[oklch(0.65_0.24_252/0.12)] text-[oklch(0.82_0.16_200)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                  <ChevronRight className={`ml-auto h-3.5 w-3.5 transition-opacity ${activeSection === id ? 'opacity-100' : 'opacity-0'}`} />
                </button>
              ))}
              <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[oklch(0.65_0.24_25)] hover:bg-[oklch(0.65_0.24_25/0.08)] transition-colors w-full"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  {t('settings.logout')}
                </button>
              </div>
            </nav>
          </aside>

          {/* Content */}
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1"
          >
            {CONTENT[activeSection] ?? <Card padding="md"><p className="text-[var(--text-tertiary)] text-sm">—</p></Card>}
          </motion.div>
        </div>
      </div>
    </main>
  )
}
