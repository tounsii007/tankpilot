import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import { LocaleProvider } from './i18n/LocaleContext'
import { SubscriptionProvider } from './billing/SubscriptionContext'
import { ToastProvider, ScrollToTopButton } from './components/ui'
import { PageTransition } from './components/layout/PageTransition'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import MobileBottomNav from './components/layout/MobileBottomNav'
import LandingPage from './pages/LandingPage'
import ComponentsPage from './pages/ComponentsPage'
import StationsPage from './pages/StationsPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import SettingsPage from './pages/SettingsPage'
import UpgradePage from './pages/UpgradePage'
import CheckoutPage from './pages/CheckoutPage'
import SubscriptionPage from './pages/SubscriptionPage'
import { useScrollToTop } from './hooks/useScrollToTop'

import { useT } from './i18n/LocaleContext'

function PlaceholderPage({ title }: { title: string }) {
  const t = useT()
  return (
    <main className="flex min-h-screen items-center justify-center px-6 pb-20 pt-24 md:pb-0">
      <div className="glass rounded-3xl px-12 py-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[oklch(0.65_0.24_252)] mb-3">{t('common.comingSoon')}</p>
        <h1 className="text-3xl font-bold text-[var(--text-primary)]">{title}</h1>
        <p className="mt-3 text-[var(--text-tertiary)]">{t('placeholder.cta')}</p>
      </div>
    </main>
  )
}

function AppInner() {
  useScrollToTop()
  return (
    <>
      <Navbar />
      <div className="pb-16 md:pb-0">
        <PageTransition>
          <Routes>
            <Route path="/"           element={<LandingPage />} />
            <Route path="/stations"   element={<StationsPage />} />
            <Route path="/dashboard"  element={<DashboardPage />} />
            <Route path="/login"      element={<LoginPage />} />
            <Route path="/signup"     element={<SignupPage />} />
            <Route path="/settings"   element={<SettingsPage />} />
            <Route path="/upgrade"    element={<UpgradePage />} />
            <Route path="/checkout"     element={<CheckoutPage />} />
            <Route path="/subscription" element={<SubscriptionPage />} />
            <Route path="/components" element={<ComponentsPage />} />
            <Route path="/features"   element={<PlaceholderPage title="Features" />} />
          </Routes>
        </PageTransition>
        <Footer />
      </div>
      <MobileBottomNav />
      <ScrollToTopButton />
    </>
  )
}

export default function App() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <SubscriptionProvider>
          <BrowserRouter>
            <ToastProvider>
              <AppInner />
            </ToastProvider>
          </BrowserRouter>
        </SubscriptionProvider>
      </ThemeProvider>
    </LocaleProvider>
  )
}
