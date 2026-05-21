/*
 * Barrel — preserves the original `server/auth/users` external surface so
 * existing `import { ... } from '../auth/users'` callers keep working.
 */

export { type UserDto, rowToDto, normalizeEmail, isValidEmail } from './_shared'
export { findUserByEmail, findUserById, findUserByOauth } from './queries'
export { type RegisterInput, type RegisterResult, registerUser } from './register'
export { type LoginResult, loginWithPassword } from './login'
export { type OAuthProfile, upsertOAuthUser } from './oauth'
export {
  type SessionDto,
  createSession, findSessionByToken, touchSession,
  revokeSession, revokeAllSessionsExcept, listActiveSessions,
} from './sessions'
export { type LogEventInput, type LoginEventDto, logLoginEvent, listLoginEvents } from './events'
