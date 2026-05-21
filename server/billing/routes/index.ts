/*
 * Billing router entrypoint. Composes the per-concern sub-routers into a
 * single Hono router mounted at /api/billing in server/index.ts. Pure
 * organisational split — every previous URL still resolves the same handler.
 */

import { Hono } from 'hono'
import config       from './config'
import subscription from './subscription'
import payments     from './payments'
import checkout     from './checkout'
import paypal       from './paypal'

const router = new Hono()
router.route('/', config)
router.route('/', subscription)
router.route('/', payments)
router.route('/', checkout)
router.route('/', paypal)

export default router
