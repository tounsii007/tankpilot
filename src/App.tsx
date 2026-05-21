import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import LandingPage from './pages/LandingPage'
import ComponentsPage from './pages/ComponentsPage'
import { ToastProvider } from './components/ui'

// Placeholder pages — replaced in later iterations
function PlaceholderPage({ title }: { title: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 pt-24">
      <div className="glass rounded-3xl px-12 py-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[oklch(0.65_0.24_252)] mb-3">
          Kommt bald
        </p>
        <h1 className="text-3xl font-bold text-[var(--text-primary)]">{title}</h1>
        <p className="mt-3 text-[var(--text-tertiary)]">
          Diese Seite wird in einer der nächsten Iterationen gebaut.
        </p>
      </div>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Navbar />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/components" element={<ComponentsPage />} />
          <Route path="/stations" element={<PlaceholderPage title="Tankstellen finden" />} />
          <Route path="/dashboard" element={<PlaceholderPage title="Dashboard" />} />
          <Route path="/features" element={<PlaceholderPage title="Features" />} />
          <Route path="/login" element={<PlaceholderPage title="Anmelden" />} />
          <Route path="/signup" element={<PlaceholderPage title="Registrieren" />} />
        </Routes>
        <Footer />
      </ToastProvider>
    </BrowserRouter>
  )
}
