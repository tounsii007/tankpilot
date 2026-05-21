import { useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import { UserPlus, MapPin, Navigation, TrendingDown } from 'lucide-react'

const STEPS = [
  {
    number: '01',
    icon: UserPlus,
    title: 'Kostenlosen Account erstellen',
    desc: 'Registriere dich in 30 Sekunden — kein Kreditkarte, kein Abo-Zwang. Einfach loslegen.',
    color: 'oklch(0.82_0.16_200)',
  },
  {
    number: '02',
    icon: MapPin,
    title: 'Standort & Fahrzeug eingeben',
    desc: 'Teile deinen Standort und wähle dein Fahrzeug — TankPilot kennt den passenden Kraftstofftyp.',
    color: 'oklch(0.65_0.24_252)',
  },
  {
    number: '03',
    icon: Navigation,
    title: 'Beste Tankstelle auf der Route',
    desc: 'TankPilot berechnet live, welche Tankstelle auf deiner Route das beste Preis-Umweg-Verhältnis bietet.',
    color: 'oklch(0.68_0.27_340)',
  },
  {
    number: '04',
    icon: TrendingDown,
    title: 'Tanken & sparen',
    desc: 'Fahre zur empfohlenen Tankstelle und beobachte deine Ersparnis live — Monat für Monat.',
    color: 'oklch(0.74_0.18_155)',
  },
]

export default function HowItWorksSection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })

  return (
    <section ref={ref} className="relative py-24 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-1/2 h-[40rem] w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_center,oklch(0.65_0.24_252/0.10),transparent_60%)] blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="mb-16 text-center"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[oklch(0.68_0.27_340)] mb-3">So funktioniert es</p>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] md:text-4xl lg:text-5xl">
            In 4 Schritten zum smarten Tanken
          </h2>
        </motion.div>

        <div className="relative">
          {/* Connector line */}
          <div className="absolute left-[2.15rem] top-12 bottom-12 hidden w-px bg-gradient-to-b from-[oklch(0.82_0.16_200/0.3)] via-[oklch(0.65_0.24_252/0.3)] to-[oklch(0.74_0.18_155/0.3)] md:block lg:left-1/2" />

          <div className="flex flex-col gap-6 lg:gap-0">
            {STEPS.map((step, i) => {
              const isLeft = i % 2 === 0
              return (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, x: isLeft ? -24 : 24 }}
                  animate={inView ? { opacity: 1, x: 0 } : {}}
                  transition={{ delay: i * 0.12, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className={`flex items-start gap-5 lg:w-1/2 lg:gap-8 ${
                    isLeft ? 'lg:self-start lg:pr-16' : 'lg:self-end lg:pl-16 lg:ml-auto'
                  }`}
                >
                  {/* Step icon */}
                  <div className="relative shrink-0">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl"
                      style={{ background: `${step.color.replace(')', '/0.15)')}`, border: `1px solid ${step.color.replace(')', '/0.3)')}` }}
                    >
                      <step.icon className="h-5 w-5" style={{ color: step.color }} />
                    </div>
                    <span
                      className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white"
                      style={{ background: step.color }}
                    >
                      {i + 1}
                    </span>
                  </div>

                  <div className="pt-0.5">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: step.color }}>
                      Schritt {step.number}
                    </span>
                    <h3 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-tertiary)]">{step.desc}</p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
