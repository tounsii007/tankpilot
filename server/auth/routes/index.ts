/*
 * Auth router entrypoint. Composes the per-concern sub-routers into a single
 * Hono router mounted at /api/auth in server/index.ts. The split is purely
 * organisational — every previous URL still resolves the same handler.
 */

import { Hono } from 'hono'
import auth        from './auth'
import sessions    from './sessions'
import oauth       from './oauth'
import tokenRoutes from './tokenRoutes'
import twofaRoutes from './twofaRoutes'
import dev         from './dev'

const router = new Hono()
router.route('/', auth)
router.route('/', sessions)
router.route('/', oauth)
router.route('/', tokenRoutes)
router.route('/', twofaRoutes)
router.route('/', dev)

export default router
