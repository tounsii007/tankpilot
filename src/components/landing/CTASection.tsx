import { useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, Apple, Smartphone } from 'lucide-react'

export default function CTASection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })

  return (
    <section ref={ref} className="py-24">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={inView ? { opacity: 1, y: 0, scale: 1 } : {}}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl"
        >
          {/* Gradient background */}
          <div className="absolute inset-0 bg-gradient-to-br from-[oklch(0.55_0.24_252)] via-[oklch(0.50_0.27_280)] to-[oklch(0.45_0.24_310)]" />
          {/* Noise texture */}
          <div className="absolute inset-0 opacity-30 mix-blend-overlay bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%22160%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%224%22 stitchTiles=%22stitch%22/><feColorMatrix values=%220 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.15 0%22/></filter><rect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23n)%22/></svg>')]" />
          {/* Glow orbs */}
          <div className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-[oklch(0.82_0.16_200/0.25)] blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-[oklch(0.68_0.27_340/0.25)] blur-3xl" />

          <div className="relative px-8 py-16 text-center md:px-16 md:py-20">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
              Starte heute noch
            </p>
            <h2 className="text-balance text-3xl font-extrabold tracking-tight text-white md:text-5xl">
              Bereit, clever zu tanken?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-pretty text-lg leading-relaxed text-white/75">
              Schließe dich über 250.000 Fahrern an, die mit TankPilot jeden Monat Geld sparen. Kostenlos und ohne Kreditkarte.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                to="/signup"
                className="group inline-flex items-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-sm font-semibold text-[oklch(0.50_0.27_280)] shadow-[0_0_32px_oklch(0_0_0/0.25)] transition-all duration-300 hover:scale-[1.03] hover:shadow-[0_0_44px_oklch(0_0_0/0.35)] active:scale-[0.98]"
              >
                Jetzt kostenlos starten
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
              <div className="flex items-center gap-3">
                <a href="#" className="flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-medium text-white backdrop-blur transition-all hover:bg-white/15">
                  <Apple className="h-4 w-4" />
                  App Store
                </a>
                <a href="#" className="flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-medium text-white backdrop-blur transition-all hover:bg-white/15">
                  <Smartphone className="h-4 w-4" />
                  Google Play
                </a>
              </div>
            </div>

            <p className="mt-6 text-xs text-white/40">
              Keine Kreditkarte · Jederzeit kündbar · DSGVO-konform
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
