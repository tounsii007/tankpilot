import type { Context } from 'hono'
import { setCookie, deleteCookie } from 'hono/cookie'
import { ACCESS_TOKEN_TTL_S, REFRESH_TOKEN_TTL_S } from './jwt'

const COOKIE_DOMAIN  = process.env.COOKIE_DOMAIN ?? undefined  // undefined = host-only
const COOKIE_SECURE  = process.env.NODE_ENV === 'production'

export const ACCESS_COOKIE  = 'tp_access'
export const REFRESH_COOKIE = 'tp_refresh'
export const SESSION_COOKIE = 'tp_sid'

interface SetTokensInput {
  accessToken:  string
  refreshToken: string
  sessionId:    string
}

export function setAuthCookies(c: Context, input: SetTokensInput) {
  // Access token: short-lived, JS-inaccessible
  setCookie(c, ACCESS_COOKIE, input.accessToken, {
    httpOnly: true,
    secure:   COOKIE_SECURE,
    sameSite: 'Lax',
    path:     '/',
    maxAge:   ACCESS_TOKEN_TTL_S,
    domain:   COOKIE_DOMAIN,
  })
  // Refresh token: long-lived, server-only path
  setCookie(c, REFRESH_COOKIE, input.refreshToken, {
    httpOnly: true,
    secure:   COOKIE_SECURE,
    sameSite: 'Lax',
    path:     '/api/auth',
    maxAge:   REFRESH_TOKEN_TTL_S,
    domain:   COOKIE_DOMAIN,
  })
  // Session id: readable by JS for "this session" badge in /sessions UI
  setCookie(c, SESSION_COOKIE, input.sessionId, {
    httpOnly: false,
    secure:   COOKIE_SECURE,
    sameSite: 'Lax',
    path:     '/',
    maxAge:   REFRESH_TOKEN_TTL_S,
    domain:   COOKIE_DOMAIN,
  })
}

export function clearAuthCookies(c: Context) {
  deleteCookie(c, ACCESS_COOKIE,  { path: '/' })
  deleteCookie(c, REFRESH_COOKIE, { path: '/api/auth' })
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
}
