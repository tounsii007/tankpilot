/*
 * User router entrypoint. Composes the per-concern sub-routers into a
 * single Hono router mounted at /api/user in server/index.ts. Pure
 * organisational split — every previous URL still resolves the same handler.
 */

import { Hono } from 'hono'
import profile  from './profile'
import vehicles from './vehicles'

const router = new Hono()
router.route('/', profile)
router.route('/', vehicles)

export default router
