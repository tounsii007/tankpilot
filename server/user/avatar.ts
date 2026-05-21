import { mkdirSync, writeFileSync, existsSync, statSync, readFileSync, unlinkSync } from 'node:fs'
import { join, extname } from 'node:path'
import { randomBytes, createHash } from 'node:crypto'

/**
 * Filesystem-backed avatar store. Replaces the previous "Base64 in DB column"
 * approach. Production deployments would swap this for S3/GCS-backed storage
 * — the public API stays identical: write returns a relative URL path,
 * delete removes the file.
 */

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? './server/uploads/avatars'
const MAX_BYTES   = 2 * 1024 * 1024  // 2 MB
const MIN_BYTES   = 32               // accept legit 1×1 GIFs (smallest is ~35 bytes)

mkdirSync(UPLOAD_DIR, { recursive: true })

export const PUBLIC_PATH_PREFIX = '/uploads/avatars'

/* ─── Image magic-byte detection ──────────────────────────────────────────── */

export type DetectedImage = { mime: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'; ext: '.png' | '.jpg' | '.webp' | '.gif' }

export function detectImageType(buf: Buffer): DetectedImage | null {
  if (buf.length < 12) return null

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mime: 'image/png', ext: '.png' }
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' }
  }
  // WEBP: RIFF....WEBP
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46
   && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) {
    return { mime: 'image/webp', ext: '.webp' }
  }
  // GIF: GIF87a or GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38
   && (buf[4] === 0x37 || buf[4] === 0x39) && buf[5] === 0x61) {
    return { mime: 'image/gif', ext: '.gif' }
  }
  return null
}

/* ─── Public API ──────────────────────────────────────────────────────────── */

export class AvatarValidationError extends Error {
  constructor(public reason: 'too_small' | 'too_large' | 'unsupported_type' | 'invalid_base64') {
    super(reason)
    this.name = 'AvatarValidationError'
  }
}

export interface UploadedAvatar {
  /** Public-facing URL path (e.g. /uploads/avatars/abc123.png). */
  url: string
  /** Filesystem path (only for tests / internal cleanup). */
  filePath: string
  /** Detected MIME type. */
  mime: string
  /** File size in bytes. */
  sizeBytes: number
}

/**
 * Accepts either:
 *  - a data URL (e.g. "data:image/png;base64,iVBOR..."), or
 *  - a plain base64 string.
 *
 * Validates magic bytes (the declared content-type is IGNORED for safety),
 * size limits, then writes to disk under a content-addressed filename.
 *
 * Returns the public URL path to store in users.avatar_url.
 */
export function saveAvatarFromBase64(userId: string, input: string): UploadedAvatar {
  // Strip data URL prefix if present
  let b64 = input
  const m = /^data:image\/[a-zA-Z0-9+\-.]+;base64,(.+)$/.exec(input)
  if (m) b64 = m[1]

  let buf: Buffer
  try {
    buf = Buffer.from(b64, 'base64')
  } catch {
    throw new AvatarValidationError('invalid_base64')
  }

  if (buf.length < MIN_BYTES) throw new AvatarValidationError('too_small')
  if (buf.length > MAX_BYTES) throw new AvatarValidationError('too_large')

  const detected = detectImageType(buf)
  if (!detected) throw new AvatarValidationError('unsupported_type')

  // Content-addressed filename: <userId-prefix>-<sha256-prefix><ext>
  // Prevents collisions, allows browser caching, doesn't leak email/name.
  const hash = createHash('sha256').update(buf).update(userId).digest('hex').slice(0, 24)
  const filename = `${hash}${detected.ext}`
  const filePath = join(UPLOAD_DIR, filename)

  // Only write if not already present (content-addressed → idempotent)
  if (!existsSync(filePath)) {
    writeFileSync(filePath, buf, { flag: 'w' })
  }

  return {
    url: `${PUBLIC_PATH_PREFIX}/${filename}`,
    filePath,
    mime: detected.mime,
    sizeBytes: buf.length,
  }
}

/**
 * Best-effort delete of an avatar URL. Silently no-ops if the file is missing
 * or the URL doesn't match our prefix (defense against path-traversal).
 */
export function deleteAvatarByUrl(url: string | null): void {
  if (!url || !url.startsWith(`${PUBLIC_PATH_PREFIX}/`)) return
  const filename = url.slice(`${PUBLIC_PATH_PREFIX}/`.length)
  // Reject anything with slashes / .. — must be a flat content-addressed name
  if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) return
  // Must match our naming pattern
  if (!/^[a-f0-9]{24}\.(png|jpg|webp|gif)$/i.test(filename)) return
  const filePath = join(UPLOAD_DIR, filename)
  if (!existsSync(filePath)) return
  try { unlinkSync(filePath) } catch { /* ignore */ }
}

/**
 * Serve helper: load an avatar by filename. Returns the bytes + MIME, or null.
 * Caller is responsible for setting Cache-Control / Content-Type headers.
 */
export function loadAvatar(filename: string): { bytes: Buffer; mime: string; etag: string } | null {
  if (!/^[a-f0-9]{24}\.(png|jpg|webp|gif)$/i.test(filename)) return null
  const filePath = join(UPLOAD_DIR, filename)
  if (!existsSync(filePath)) return null
  try {
    const bytes = readFileSync(filePath)
    const detected = detectImageType(bytes)
    const stat = statSync(filePath)
    return {
      bytes,
      mime: detected?.mime ?? 'application/octet-stream',
      etag: `"${stat.size}-${stat.mtimeMs.toString(36)}"`,
    }
  } catch {
    return null
  }
}

/** Total bytes used by all avatars (for /health/deep stats). */
export function totalAvatarBytes(): number {
  try {
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs')
    const files = readdirSync(UPLOAD_DIR)
    return files.reduce((sum: number, f: string) => {
      try { return sum + statSync(join(UPLOAD_DIR, f)).size } catch { return sum }
    }, 0)
  } catch { return 0 }
}

/** Stable random ID — used by tests + some routes. */
export function randomAvatarId(): string {
  return randomBytes(8).toString('hex')
}

/** Returns a non-default extension list (for content-type negotiation tests). */
export function knownExtensions(): string[] {
  return ['.png', '.jpg', '.webp', '.gif']
}

void extname  // keep node:path import even if unused at call-site
