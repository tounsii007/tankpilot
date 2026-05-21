import { type ReactNode, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface MobileCarouselProps {
  children: ReactNode[]
  className?: string
}

/**
 * On mobile: horizontal scroll snap carousel.
 * On desktop: regular flex/grid layout via CSS (pass className="hidden md:contents").
 */
export function MobileCarousel({ children, className = '' }: MobileCarouselProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(0)
  const count = children.length

  const scroll = (dir: -1 | 1) => {
    const next = Math.min(Math.max(idx + dir, 0), count - 1)
    setIdx(next)
    if (ref.current) {
      const card = ref.current.children[next] as HTMLElement
      card?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }
  }

  return (
    <div className={`md:hidden ${className}`}>
      <div
        ref={ref}
        className="flex gap-3 overflow-x-auto scroll-snap-x scrollbar-hide pb-2"
      >
        {children.map((child, i) => (
          <div key={i} className="scroll-snap-start shrink-0 w-[80vw] max-w-xs">
            {child}
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <button
            onClick={() => scroll(-1)}
            disabled={idx === 0}
            className="flex h-7 w-7 items-center justify-center rounded-full glass disabled:opacity-30 transition-opacity"
          >
            <ChevronLeft className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          </button>
          <div className="flex gap-1">
            {Array.from({ length: count }, (_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === idx ? 'w-4 bg-[oklch(0.65_0.24_252)]' : 'w-1.5 bg-[var(--border-default)]'
                }`}
              />
            ))}
          </div>
          <button
            onClick={() => scroll(1)}
            disabled={idx === count - 1}
            className="flex h-7 w-7 items-center justify-center rounded-full glass disabled:opacity-30 transition-opacity"
          >
            <ChevronRight className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          </button>
        </div>
      )}
    </div>
  )
}
