import { type CSSProperties, type ReactElement } from 'react'
import type { Locale } from '../../i18n/LocaleContext'

interface FlagIconProps {
  locale: Locale
  size?: number
  className?: string
  rounded?: boolean
  title?: string
}

/**
 * Inline SVG flags — no external dependencies, dark-mode friendly.
 * Crisp at any DPR and accessible (role="img" + title).
 */
export function FlagIcon({ locale, size = 18, className = '', rounded = true, title }: FlagIconProps) {
  const style: CSSProperties = {
    width: size,
    height: Math.round((size * 3) / 4),
    borderRadius: rounded ? Math.max(2, size / 8) : 0,
    flexShrink: 0,
  }

  const aria = title ?? LABELS[locale]

  return (
    <span
      role="img"
      aria-label={aria}
      title={aria}
      className={`inline-block overflow-hidden ring-1 ring-black/10 ${className}`}
      style={style}
    >
      {FLAGS[locale]}
    </span>
  )
}

const LABELS: Record<Locale, string> = {
  de: 'Deutsch',
  en: 'English',
  fr: 'Français',
}

const FLAGS: Record<Locale, ReactElement> = {
  /** Germany — black / red / gold horizontal stripes */
  de: (
    <svg viewBox="0 0 24 18" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="24" height="6"  y="0"  fill="#000" />
      <rect width="24" height="6"  y="6"  fill="#DD0000" />
      <rect width="24" height="6"  y="12" fill="#FFCE00" />
    </svg>
  ),

  /** United Kingdom — Union Jack (simplified, properly proportioned) */
  en: (
    <svg viewBox="0 0 60 30" width="100%" height="100%" preserveAspectRatio="none">
      <clipPath id="uk-t">
        <path d="M30 15 v15 h-30 z M30 15 v15 h30 z M30 15 v-15 h30 z M30 15 v-15 h-30 z" />
      </clipPath>
      <rect width="60" height="30" fill="#012169" />
      {/* White diagonals */}
      <path d="M0 0 L60 30 M60 0 L0 30" stroke="#fff" strokeWidth="6" />
      {/* Red diagonals (clipped) */}
      <path d="M0 0 L60 30 M60 0 L0 30" clipPath="url(#uk-t)" stroke="#C8102E" strokeWidth="4" />
      {/* White cross */}
      <path d="M30 0 v30 M0 15 h60" stroke="#fff" strokeWidth="10" />
      {/* Red cross */}
      <path d="M30 0 v30 M0 15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  ),

  /** France — blue / white / red vertical stripes */
  fr: (
    <svg viewBox="0 0 24 18" width="100%" height="100%" preserveAspectRatio="none">
      <rect width="8" height="18" x="0"  fill="#002395" />
      <rect width="8" height="18" x="8"  fill="#FFFFFF" />
      <rect width="8" height="18" x="16" fill="#ED2939" />
    </svg>
  ),
}
