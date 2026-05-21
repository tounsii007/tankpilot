/*
 * Dev-only auth helpers. These endpoints short-circuit to 404 in production
 * and exist solely to support local UI affordances like "show last email link".
 */

import { Hono } from 'hono'
import { requireAuth } from '../../middleware/auth'
import { listRecentEmails } from '../email'

const router = new Hono()

/* ─── DEV-only: last-emails helper for the in-app "show last link" banner ─ */
router.get('/_dev/recent-emails', requireAuth, (c) => {
  if (process.env.NODE_ENV === 'production') return c.json({ error: 'Not available' }, 404)
  const emails = listRecentEmails(c.get('userEmail'), 5)
  return c.json({ emails })
})

export default router
