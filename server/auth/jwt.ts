import { SignJWT, jwtVerify, errors as joseErrors } from 'jose'

const JWT_SECRET = process.env.JWT_SECRET
  ?? (process.env.NODE_ENV === 'production'
        ? (() => { throw new Error('JWT_SECRET env var required in production') })()
        : 'dev-only-secret-do-not-use-in-prod-this-is-not-secure-but-32-chars+')

const SECRET_KEY = new TextEncoder().encode(JWT_SECRET)

const ISS = 'tankpilot'
const AUD = 'tankpilot-web'

export const ACCESS_TOKEN_TTL_S  = 15 * 60          // 15 minutes
export const REFRESH_TOKEN_TTL_S = 60 * 60 * 24 * 30 // 30 days

export interface AccessClaims {
  sub: string        // user id
  email: string
}

export async function signAccessToken(claims: AccessClaims): Promise<string> {
  return new SignJWT({ email: claims.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(ISS)
    .setAudience(AUD)
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_S}s`)
    .sign(SECRET_KEY)
}

export interface VerifiedAccess {
  userId: string
  email: string
}

export async function verifyAccessToken(token: string): Promise<VerifiedAccess | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY, {
      issuer: ISS,
      audience: AUD,
      algorithms: ['HS256'],
    })
    if (!payload.sub || typeof payload.email !== 'string') return null
    return { userId: payload.sub, email: payload.email }
  } catch (err) {
    if (err instanceof joseErrors.JWTExpired) return null
    if (err instanceof joseErrors.JWTInvalid) return null
    if (err instanceof joseErrors.JWSSignatureVerificationFailed) return null
    return null
  }
}
