import { useRef, useState } from 'react'
import { Camera, X, Upload } from 'lucide-react'

interface AvatarUploadProps {
  name: string
  src?: string | null
  onChange: (dataUrl: string | null) => void
}

const GRADIENTS = [
  'linear-gradient(135deg, oklch(0.82 0.16 200), oklch(0.65 0.24 252), oklch(0.68 0.27 340))',
  'linear-gradient(135deg, oklch(0.74 0.18 155), oklch(0.82 0.17 80))',
  'linear-gradient(135deg, oklch(0.68 0.27 340), oklch(0.65 0.24 25))',
  'linear-gradient(135deg, oklch(0.70 0.18 230), oklch(0.65 0.24 252))',
]

function hashCode(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i) | 0
  return Math.abs(h)
}

export function AvatarUpload({ name, src, onChange }: AvatarUploadProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const gradient = GRADIENTS[hashCode(name) % GRADIENTS.length]
  const initial = name.trim().charAt(0).toUpperCase() || '?'

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    if (file.size > 2 * 1024 * 1024) return
    const reader = new FileReader()
    reader.onload = (ev) => onChange(typeof ev.target?.result === 'string' ? ev.target.result : null)
    reader.readAsDataURL(file)
  }

  return (
    <div className="relative">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault(); setDragOver(false)
          const file = e.dataTransfer.files[0]
          if (file) handleFile(file)
        }}
        className={`relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl shadow-[0_0_24px_oklch(0.65_0.24_252/0.3)] transition-all duration-200 ${
          dragOver ? 'ring-2 ring-[oklch(0.82_0.16_200)] ring-offset-2 ring-offset-[var(--bg-base)] scale-105' : ''
        }`}
        style={src ? undefined : { background: gradient }}
      >
        {src ? (
          <img src={src} alt={name} className="h-full w-full object-cover" />
        ) : (
          <span className="text-3xl font-bold text-white">{initial}</span>
        )}

        {dragOver && (
          <div className="absolute inset-0 flex items-center justify-center bg-[oklch(0.09_0.025_254/0.7)] backdrop-blur-sm">
            <Upload className="h-6 w-6 text-white" />
          </div>
        )}
      </div>

      <button
        onClick={() => fileRef.current?.click()}
        className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-elev-3)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:scale-110 transition-all"
        aria-label="Avatar ändern"
      >
        <Camera className="h-3.5 w-3.5" />
      </button>

      {src && (
        <button
          onClick={() => onChange(null)}
          className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[oklch(0.65_0.24_25/0.9)] text-white hover:scale-110 transition-all"
          aria-label="Avatar entfernen"
        >
          <X className="h-3 w-3" />
        </button>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) handleFile(file)
          e.target.value = ''
        }}
      />
    </div>
  )
}
