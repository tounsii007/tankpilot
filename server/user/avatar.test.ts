import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

let uploadDir: string

beforeAll(() => {
  uploadDir = mkdtempSync(join(tmpdir(), 'tp-avatar-'))
  process.env.UPLOAD_DIR = uploadDir
  process.env.DB_PATH = join(uploadDir, 'avatar.db')
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAA'
  process.env.NODE_ENV = 'test'
})

async function loadModule() {
  return await import('./avatar')
}

/* ─── Minimal valid image bytes ──────────────────────────────────────────── */

// 1×1 transparent PNG
const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000005000165f7af100000000049454e44ae426082',
  'hex',
)
// 1×1 JPEG (smallest valid)
const TINY_JPEG = Buffer.from(
  'ffd8ffe000104a46494600010100000100010000ffdb004300080606070605080707070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30313434341f27393d38323c2e333432ffdb0043010909090c0b0c180d0d1832211c213232323232323232323232323232323232323232323232323232323232323232323232323232323232323232323232323232323232ffc00011080001000103012200021101031101ffc4001f0000010501010101010100000000000000000102030405060708090a0bffc400b5100002010303020403050504040000017d01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9faffc4001f0100030101010101010101010000000000000102030405060708090a0bffc400b51100020102040403040705040400010277000102031104052131061241510761711322328108144291a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9faffda000c03010002110311003f00fbfffd9',
  'hex',
)
// 1×1 GIF (with GIF89a header)
const TINY_GIF = Buffer.from('47494638396101000100800100000000ffffff21f9040100000000002c00000000010001000002024401003b', 'hex')
// 12-byte WebP header + RIFF wrapping
const TINY_WEBP = Buffer.concat([
  Buffer.from('52494646', 'hex'), // "RIFF"
  Buffer.from([0x20, 0x00, 0x00, 0x00]),
  Buffer.from('57454250', 'hex'), // "WEBP"
  Buffer.from('5650384c', 'hex'), // VP8L chunk
  Buffer.from([0x10, 0x00, 0x00, 0x00]),
  Buffer.alloc(16, 0),
])

function asDataUrl(buf: Buffer, mime: string): string {
  return `data:${mime};base64,${buf.toString('base64')}`
}

describe('detectImageType', () => {
  it('detects PNG via magic bytes', async () => {
    const { detectImageType } = await loadModule()
    expect(detectImageType(TINY_PNG)?.mime).toBe('image/png')
  })
  it('detects JPEG', async () => {
    const { detectImageType } = await loadModule()
    expect(detectImageType(TINY_JPEG)?.mime).toBe('image/jpeg')
  })
  it('detects GIF89a', async () => {
    const { detectImageType } = await loadModule()
    expect(detectImageType(TINY_GIF)?.mime).toBe('image/gif')
  })
  it('detects WebP', async () => {
    const { detectImageType } = await loadModule()
    expect(detectImageType(TINY_WEBP)?.mime).toBe('image/webp')
  })
  it('returns null for non-images', async () => {
    const { detectImageType } = await loadModule()
    expect(detectImageType(Buffer.from('plain text content here at least 12 bytes'))).toBeNull()
    expect(detectImageType(Buffer.from('SVG<script>alert(1)</script>'))).toBeNull()
  })
})

describe('saveAvatarFromBase64', () => {
  beforeEach(() => {
    // Clear upload dir per test
    rmSync(uploadDir, { recursive: true, force: true })
    require('node:fs').mkdirSync(uploadDir, { recursive: true })
  })

  it('saves a valid PNG and returns a public URL', async () => {
    const { saveAvatarFromBase64 } = await loadModule()
    const result = saveAvatarFromBase64('user-1', asDataUrl(TINY_PNG, 'image/png'))
    expect(result.mime).toBe('image/png')
    expect(result.url).toMatch(/^\/uploads\/avatars\/[a-f0-9]{24}\.png$/)
    expect(existsSync(result.filePath)).toBe(true)
  })

  it('accepts raw base64 without the data URL prefix', async () => {
    const { saveAvatarFromBase64 } = await loadModule()
    const result = saveAvatarFromBase64('user-1', TINY_PNG.toString('base64'))
    expect(result.mime).toBe('image/png')
  })

  it('content-addresses: identical bytes from same user → same URL', async () => {
    const { saveAvatarFromBase64 } = await loadModule()
    const a = saveAvatarFromBase64('user-1', asDataUrl(TINY_PNG, 'image/png'))
    const b = saveAvatarFromBase64('user-1', asDataUrl(TINY_PNG, 'image/png'))
    expect(a.url).toBe(b.url)
  })

  it('different users get different URLs for the same image bytes', async () => {
    const { saveAvatarFromBase64 } = await loadModule()
    const a = saveAvatarFromBase64('user-A', asDataUrl(TINY_PNG, 'image/png'))
    const b = saveAvatarFromBase64('user-B', asDataUrl(TINY_PNG, 'image/png'))
    expect(a.url).not.toBe(b.url)
  })

  it('ignores the declared MIME and uses magic bytes', async () => {
    const { saveAvatarFromBase64 } = await loadModule()
    // Lying about the type — declared "image/png" but bytes are JPEG
    const result = saveAvatarFromBase64('user-1', asDataUrl(TINY_JPEG, 'image/png'))
    expect(result.mime).toBe('image/jpeg')  // detected from bytes, not declaration
    expect(result.url).toMatch(/\.jpg$/)
  })

  it('rejects too small (< 32 bytes)', async () => {
    const { saveAvatarFromBase64, AvatarValidationError } = await loadModule()
    // 8 bytes of PNG header only → magic bytes pass, size fails
    expect(() => saveAvatarFromBase64('user-1', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64')))
      .toThrow(AvatarValidationError)
  })

  it('rejects non-image bytes (e.g. SVG with script tag)', async () => {
    const { saveAvatarFromBase64, AvatarValidationError } = await loadModule()
    const evil = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect/></svg>')
    expect(() => saveAvatarFromBase64('user-1', evil.toString('base64')))
      .toThrow(AvatarValidationError)
  })

  it('rejects oversize images (> 2 MB)', async () => {
    const { saveAvatarFromBase64, AvatarValidationError } = await loadModule()
    // Fake a "PNG" header followed by 3 MB of zeros — magic bytes pass, size fails
    const big = Buffer.concat([
      TINY_PNG.subarray(0, 8),
      Buffer.alloc(3 * 1024 * 1024, 0),
    ])
    expect(() => saveAvatarFromBase64('user-1', big.toString('base64')))
      .toThrow(AvatarValidationError)
  })
})

describe('deleteAvatarByUrl', () => {
  it('removes a stored file', async () => {
    const { saveAvatarFromBase64, deleteAvatarByUrl } = await loadModule()
    const result = saveAvatarFromBase64('user-1', asDataUrl(TINY_PNG, 'image/png'))
    expect(existsSync(result.filePath)).toBe(true)
    deleteAvatarByUrl(result.url)
    expect(existsSync(result.filePath)).toBe(false)
  })

  it('ignores null URLs', async () => {
    const { deleteAvatarByUrl } = await loadModule()
    expect(() => deleteAvatarByUrl(null)).not.toThrow()
  })

  it('refuses path traversal attempts', async () => {
    const { deleteAvatarByUrl } = await loadModule()
    // Try to escape upload dir
    expect(() => deleteAvatarByUrl('/uploads/avatars/../../../etc/passwd')).not.toThrow()
    expect(() => deleteAvatarByUrl('/uploads/avatars/..%2F..%2Fpasswd')).not.toThrow()
  })

  it('refuses URLs outside our prefix', async () => {
    const { deleteAvatarByUrl } = await loadModule()
    expect(() => deleteAvatarByUrl('https://evil.com/x.png')).not.toThrow()
    expect(() => deleteAvatarByUrl('/elsewhere/foo.png')).not.toThrow()
  })
})

describe('loadAvatar', () => {
  it('returns bytes + mime + etag for a stored file', async () => {
    const { saveAvatarFromBase64, loadAvatar } = await loadModule()
    const saved = saveAvatarFromBase64('user-1', asDataUrl(TINY_PNG, 'image/png'))
    const filename = saved.url.split('/').pop()!
    const loaded = loadAvatar(filename)
    expect(loaded).not.toBeNull()
    expect(loaded!.mime).toBe('image/png')
    expect(loaded!.etag).toMatch(/^".+"$/)
    expect(loaded!.bytes.equals(TINY_PNG)).toBe(true)
  })

  it('refuses path traversal in filename', async () => {
    const { loadAvatar } = await loadModule()
    expect(loadAvatar('../../passwd')).toBeNull()
    expect(loadAvatar('abc/def.png')).toBeNull()
    expect(loadAvatar('whatever.exe')).toBeNull()
  })

  it('returns null for missing files', async () => {
    const { loadAvatar } = await loadModule()
    expect(loadAvatar('0123456789abcdef01234567.png')).toBeNull()
  })
})
