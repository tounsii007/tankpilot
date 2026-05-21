import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, TrendingDown, Shield, Star } from 'lucide-react'

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.7, ease: [0.16, 1, 0.3, 1] },
  }),
}

const TRUST_ITEMS = [
  { icon: Star, text: '4.9 ★ App-Bewertung' },
  { icon: Shield, text: 'DSGVO-konform' },
  { icon: TrendingDown, text: 'Ø 12% Ersparnis' },
]

export default function HeroSection() {
  return (
    <section className="relative min-h-screen overflow-hidden pt-24 pb-16">
      {/* Background blobs */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="absolute -top-32 left-1/4 h-[52rem] w-[52rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,oklch(0.65_0.24_252/0.22),transparent_65%)] blur-3xl animate-aurora" />
        <div className="absolute top-1/4 -right-32 h-[44rem] w-[44rem] rounded-full bg-[radial-gradient(circle_at_center,oklch(0.68_0.27_340/0.18),transparent_65%)] blur-3xl animate-aurora" style={{ animationDelay: '-6s' }} />
        <div className="absolute bottom-0 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,oklch(0.82_0.16_200/0.14),transparent_65%)] blur-3xl animate-aurora" style={{ animationDelay: '-12s' }} />
        {/* Grid overlay */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2260%22 height=%2260%22><path d=%22M60 0H0v60%22 fill=%22none%22 stroke=%22oklch(1_0_0/0.025)%22 stroke-width=%221%22/></svg>')] bg-[size:60px_60px]" />
      </div>

      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <div className="flex flex-col items-center text-center">

          {/* Badge */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={0}
            className="mb-8 inline-flex items-center gap-2 rounded-full glass px-4 py-1.5"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[oklch(0.74_0.18_155)] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[oklch(0.74_0.18_155)]" />
            </span>
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-secondary)]">
              Deutschlands smarteste Tank-App
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={1}
            className="text-balance text-[clamp(2.6rem,7vw,5rem)] font-extrabold leading-[1.04] tracking-[-0.03em] text-[var(--text-primary)]"
          >
            Spare bei jedem Tank.
            <br />
            <span className="gradient-text">Intelligent. Einfach.</span>
            <br />
            Jederzeit.
          </motion.h1>

          {/* Subline */}
          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={2}
            className="mt-7 max-w-2xl text-pretty text-lg leading-relaxed text-[var(--text-secondary)] md:text-xl"
          >
            TankPilot findet die günstigste Tankstelle auf deiner Route, trackt deine Kraftstoffkosten und zeigt dir, wann du am besten tankst — alles in Echtzeit.
          </motion.p>

          {/* CTAs */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={3}
            className="mt-10 flex flex-col items-center gap-4 sm:flex-row"
          >
            <Link
              to="/signup"
              className="group relative inline-flex items-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[oklch(0.55_0.24_252)] via-[oklch(0.60_0.24_270)] to-[oklch(0.65_0.24_295)] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_0_32px_oklch(0.65_0.24_252/0.45)] transition-all duration-300 hover:shadow-[0_0_44px_oklch(0.65_0.24_252/0.6)] hover:scale-[1.03] active:scale-[0.98]"
            >
              <span>Jetzt kostenlos starten</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            </Link>
            <Link
              to="/stations"
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-default)] glass px-7 py-3.5 text-sm font-semibold text-[var(--text-primary)] transition-all duration-200 hover:border-[var(--border-strong)] hover:bg-[var(--border-subtle)]"
            >
              <MapPin className="h-4 w-4 text-[oklch(0.82_0.16_200)]" />
              Tankstellen erkunden
            </Link>
          </motion.div>

          {/* Trust bar */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={4}
            className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3"
          >
            {TRUST_ITEMS.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2 text-sm text-[var(--text-tertiary)]">
                <Icon className="h-3.5 w-3.5 text-[oklch(0.82_0.16_200)]" />
                {text}
              </div>
            ))}
          </motion.div>

          {/* App preview mockup */}
          <motion.div
            initial={{ opacity: 0, y: 48, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.55, duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="relative mt-20 w-full max-w-4xl"
          >
            {/* Glow under card */}
            <div className="absolute -inset-8 -z-10 rounded-3xl bg-[radial-gradient(ellipse_at_center,oklch(0.65_0.24_252/0.25),transparent_70%)] blur-2xl" />

            <div className="gradient-border overflow-hidden rounded-3xl shadow-[var(--shadow-card)]">
              {/* Fake browser bar */}
              <div className="flex items-center gap-2 bg-[var(--bg-elev-2)] px-4 py-3 border-b border-[var(--border-subtle)]">
                <div className="flex gap-1.5">
                  {['oklch(0.65_0.24_25)', 'oklch(0.82_0.17_80)', 'oklch(0.74_0.18_155)'].map(c => (
                    <span key={c} className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
                  ))}
                </div>
                <div className="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-[var(--bg-elev-3)] px-3 text-xs text-[var(--text-disabled)]">
                  <MapPin className="h-3 w-3" />
                  tankpilot.app
                </div>
              </div>

              {/* App preview content */}
              <div className="bg-[var(--bg-elev-1)] p-6 md:p-8">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {/* Price card 1 */}
                  {[
                    { name: 'ARAL A100', price: '1.789', type: 'E10', dist: '0.4 km', tag: 'Günstigste', color: 'oklch(0.74_0.18_155)', badge: 'bg-[oklch(0.74_0.18_155/0.15)] text-[oklch(0.74_0.18_155)]' },
                    { name: 'Shell V-Power', price: '1.819', type: 'E10', dist: '1.1 km', tag: 'Beliebt', color: 'oklch(0.82_0.16_200)', badge: 'bg-[oklch(0.82_0.16_200/0.15)] text-[oklch(0.82_0.16_200)]' },
                    { name: 'BP Connect', price: '1.832', type: 'E10', dist: '2.3 km', tag: 'Auf Route', color: 'oklch(0.82_0.17_80)', badge: 'bg-[oklch(0.82_0.17_80/0.15)] text-[oklch(0.82_0.17_80)]' },
                  ].map((s, i) => (
                    <div key={i} className="relative rounded-2xl glass p-4 transition-all duration-200 hover:border-[var(--border-strong)]">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="text-xs text-[var(--text-tertiary)] mb-0.5">{s.type} · {s.dist}</p>
                          <p className="text-sm font-semibold text-[var(--text-primary)]">{s.name}</p>
                        </div>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.badge}`}>{s.tag}</span>
                      </div>
                      <div className="flex items-end gap-0.5">
                        <span className="text-3xl font-extrabold tracking-tight" style={{ color: s.color }}>{s.price}</span>
                        <span className="mb-0.5 text-sm text-[var(--text-tertiary)]">€/L</span>
                      </div>
                      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-elev-3)]">
                        <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${85 - i * 12}%`, background: s.color }} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Savings bar */}
                <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[oklch(0.74_0.18_155/0.08)] border border-[oklch(0.74_0.18_155/0.2)] px-4 py-3">
                  <TrendingDown className="h-5 w-5 shrink-0 text-[oklch(0.74_0.18_155)]" />
                  <p className="text-sm text-[var(--text-secondary)]">
                    <span className="font-semibold text-[oklch(0.74_0.18_155)]">Du sparst 2,15 € </span>
                    bei 45L gegenüber der teuersten Option auf deiner Route.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
