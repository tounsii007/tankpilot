import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import { LocaleProvider } from './i18n/LocaleContext'
import { AuthProvider } from './contexts/AuthContext'
import { NotificationsProvider } from './contexts/NotificationsContext'
import { SubscriptionProvider } from './billing/SubscriptionContext'
import { ToastProvider, ScrollToTopButton, Spinner } from './components/ui'
import { PageTransition } from './components/layout/PageTransition'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import MobileBottomNav from './components/layout/MobileBottomNav'
import { EmailVerificationBanner } from './components/auth/EmailVerificationBanner'
import { ErrorBoundary } from './components/layout/ErrorBoundary'
import { useLocation } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import { useScrollToTop } from './hooks/useScrollToTop'
import { useServerSettings } from './hooks/useServerSettings'
import { useT } from './i18n/LocaleContext'

// Lazy-loaded routes — load on demand, keeps initial bundle slim
const ComponentsPage   = lazy(() => import('./pages/ComponentsPage'))
const StationsPage     = lazy(() => import('./pages/StationsPage'))
const DashboardPage    = lazy(() => import('./pages/DashboardPage'))
const LoginPage        = lazy(() => import('./pages/LoginPage'))
const SignupPage       = lazy(() => import('./pages/SignupPage'))
const SettingsPage     = lazy(() => import('./pages/SettingsPage'))
const UpgradePage      = lazy(() => import('./pages/UpgradePage'))
const CheckoutPage     = lazy(() => import('./pages/CheckoutPage'))
const SubscriptionPage    = lazy(() => import('./pages/SubscriptionPage'))
const ForgotPasswordPage  = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage   = lazy(() => import('./pages/ResetPasswordPage'))
const VerifyEmailPage     = lazy(() => import('./pages/VerifyEmailPage'))

function RouteSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner size="lg" />
    </div>
  )
}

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
  useServerSettings()
  const { pathname } = useLocation()
  return (
    <>
      <Navbar />
      <EmailVerificationBanner />
      <div className="pb-16 md:pb-0">
        <PageTransition>
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<RouteSpinner />}>
              <Routes>
                <Route path="/"                element={<LandingPage />} />
                <Route path="/stations"        element={<StationsPage />} />
                <Route path="/dashboard"       element={<DashboardPage />} />
                <Route path="/login"           element={<LoginPage />} />
                <Route path="/signup"          element={<SignupPage />} />
                <Route path="/settings"        element={<SettingsPage />} />
                <Route path="/upgrade"         element={<UpgradePage />} />
                <Route path="/checkout"        element={<CheckoutPage />} />
                <Route path="/subscription"    element={<SubscriptionPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password"  element={<ResetPasswordPage />} />
                <Route path="/verify-email"    element={<VerifyEmailPage />} />
                <Route path="/components"      element={<ComponentsPage />} />
                <Route path="/features"        element={<PlaceholderPage title="Features" />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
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
        <AuthProvider>
          <NotificationsProvider>
            <SubscriptionProvider>
              <BrowserRouter>
                <ToastProvider>
                  <AppInner />
                </ToastProvider>
              </BrowserRouter>
            </SubscriptionProvider>
          </NotificationsProvider>
        </AuthProvider>
      </ThemeProvider>
    </LocaleProvider>
  )
}
