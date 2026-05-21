/*
 * Notifications router entrypoint. Composes the per-concern sub-routers
 * into a single Hono router mounted at /api/notifications in server/index.ts.
 * The feed sub-router uses '/' as its base, so it owns the bare prefix.
 */

import { Hono } from 'hono'
import settings from './settings'
import alerts   from './alerts'
import feed     from './feed'
import dev      from './dev'

const router = new Hono()
router.route('/', settings)
router.route('/', alerts)
router.route('/', feed)
router.route('/', dev)

export default router
