'use client'

import { createClient } from '@/lib/supabase'
import { isStaff } from '@/lib/roles'

const API = process.env.NEXT_PUBLIC_API_URL

// The signed-in staff member's studio and roles — what every dashboard page bootstraps from.
//
// Fetched once and cached in memory for the life of the tab: org/roles rarely change, and the
// sidebar navigates client-side (next/link), so a page switch only pays for its own data call.
// A reload, or opening the app again, starts from the copy saved on this device, so pages load their
// data at once instead of after two more round trips; it's checked with the API in the background.
// The access token is never cached — it's read from the Supabase
// session on every call, so token refreshes are picked up.
//
// Roles here only decide what the UI renders; the API enforces every permission itself.

// GET /api/organisations/mine — loosely typed like the rest of the dashboard's org reads;
// Settings uses most of these fields, other pages just `id` / `slug` / `currency`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MyOrg = { id: string; slug: string; currency?: string; timezone?: string | null } & Record<string, any>

export type OrgContext =
  | { status: 'ok'; token: string; org: MyOrg; roles: string[]; permissions: string[]; firstName: string | null }
  | { status: 'signed-out' } // → /login
  | { status: 'no-org' }     // → /onboarding

// permissions: the caller's named permissions at this studio (GET /me/permissions), e.g.
// "pass.issue". Newer screens gate on these via lib/permissions' can(); older ones still use roles.
type Loaded = { org: MyOrg; roles: string[]; permissions: string[]; firstName: string | null }

/** Pseudo-role for CalaStudio's own platform admins — see fetchOrgAndRoles. */
export const PLATFORM_ADMIN = 'platform_admin'
const withPlatformAdmin = (roles: string[], isAdmin: unknown) =>
  isAdmin === true && !roles.includes(PLATFORM_ADMIN) ? [...roles, PLATFORM_ADMIN] : roles
let cached: ({ userId: string } & Loaded) | null = null

const STORE_KEY = 'calastudio-org-context'
const STORE_DAYS = 7
function readStored(userId: string): Loaded | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null')
    if (s?.userId !== userId || Date.now() - s.at > STORE_DAYS * 864e5 || !s.org?.id || !isStaff(s.roles)) return null
    const chosen = readChoice(userId)
    if (chosen && chosen !== s.org.id) return null
    return { org: s.org, roles: s.roles, permissions: s.permissions, firstName: s.firstName }
  } catch { return null }
}
// Staff only: members don't use the dashboard.
function writeStored(userId: string, l: Loaded | null) {
  try {
    if (l && isStaff(l.roles)) localStorage.setItem(STORE_KEY, JSON.stringify({ userId, at: Date.now(), ...l }))
    else localStorage.removeItem(STORE_KEY)
  } catch { /* storage unavailable */ }
}

// What the page may show, and the clock and currency it shows it in, depend on these; anything else
// can wait for the next page.
const accessKey = (l: Loaded) => JSON.stringify([l.org.id, l.org.currency, l.org.timezone, [...l.roles].sort(), [...l.permissions].sort()])

// The page is already showing from the saved copy. If their access has changed since, start again.
async function checkStored(token: string, userId: string, shown: Loaded) {
  const fresh = await fetchOrgAndRoles(token, userId).catch(() => undefined)
  // Signed out, switched studio or saved Settings meanwhile: that already replaced this copy.
  if (fresh === undefined || cached?.org !== shown.org) return
  // Couldn't be read (no access now, or the API is down): next load asks properly.
  if (fresh === null) { writeStored(userId, null); return }
  // Roles or permissions come back empty when that request fails (/mine only returns a studio where
  // they're staff); keep what we had.
  if (fresh.roles.length === 0) return
  if (fresh.permissions.length === 0) fresh.permissions = shown.permissions
  cached = { userId, ...fresh }
  writeStored(userId, fresh)
  if (accessKey(fresh) !== accessKey(shown)) window.location.reload()
}

let inflight: { userId: string; promise: Promise<Loaded | null> } | null = null

// Studio switcher: someone on staff at more than one studio picks which one the dashboard shows.
// The choice is per browser and per user; /mine?org_id= returns that studio only if they still
// hold a staff role there (404 otherwise, and the choice is dropped).
const choiceKey = (userId: string) => `calastudio-studio:${userId}`
function readChoice(userId: string): string | null {
  try { return localStorage.getItem(choiceKey(userId)) } catch { return null }
}
function writeChoice(userId: string, orgId: string | null) {
  try { if (orgId) localStorage.setItem(choiceKey(userId), orgId); else localStorage.removeItem(choiceKey(userId)) } catch { /* storage unavailable */ }
}

export interface MyStudio { id: string; name: string; slug: string; logo_url: string | null; roles: string[] }
let studiosCache: { userId: string; promise: Promise<MyStudio[]> } | null = null

/** Every studio where the signed-in person has a staff role (GET /api/me/studios); [] if unavailable. */
export async function getMyStudios(): Promise<MyStudio[]> {
  const { data: { session } } = await createClient().auth.getSession()
  if (!session) return []
  if (studiosCache?.userId !== session.user.id) {
    const promise = fetch(`${API}/api/me/studios`, { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then(r => (r.ok ? r.json() : []))
      .then(d => (Array.isArray(d) ? d : []))
      .catch(() => [])
    studiosCache = { userId: session.user.id, promise }
  }
  return studiosCache.promise
}

/** Make this studio the one the dashboard opens (e.g. one just created in onboarding). */
export async function rememberStudio(orgId: string) {
  const { data: { session } } = await createClient().auth.getSession()
  if (session) writeChoice(session.user.id, orgId)
  clearOrgContext()
}

/** Show another studio: remember it, then reload the dashboard so nothing from this one lingers. */
export async function switchStudio(orgId: string) {
  await rememberStudio(orgId)
  window.location.assign('/dashboard')
}

async function fetchOrgAndRoles(token: string, userId: string): Promise<Loaded | null> {
  const headers = { Authorization: `Bearer ${token}` }
  const chosen = readChoice(userId)
  let orgRes = await fetch(`${API}/api/organisations/mine${chosen ? `?org_id=${encodeURIComponent(chosen)}` : ''}`, { headers })
  // 404: no staff role there any more; 400: a malformed id. Either way, drop it and use the default.
  if (!orgRes.ok && chosen && (orgRes.status === 404 || orgRes.status === 400)) {
    writeChoice(userId, null)
    orgRes = await fetch(`${API}/api/organisations/mine`, { headers })
  }
  if (!orgRes.ok) return null
  const org: MyOrg = await orgRes.json()
  const permissions = fetch(`${API}/api/organisations/${org.id}/me/permissions`, { headers })
    .then(r => (r.ok ? r.json() : null))
    .then(d => (Array.isArray(d?.permissions) ? (d.permissions as string[]) : []))
    .catch(() => [] as string[])
  // Use roles, the platform-admin flag and the first name off the org response when the API
  // includes all three; otherwise one more call (/my-role carries them, the first name feeding the
  // dashboard greeting). A CalaStudio platform admin (Travel Engine staff) is not a studio role: it
  // rides in `roles` as PLATFORM_ADMIN so the sidebar can gate its link; lib/roles' studio checks
  // never match it.
  if (Array.isArray(org.roles) && 'is_platform_admin' in org && org.first_name) {
    return { org, roles: withPlatformAdmin(org.roles, org.is_platform_admin), permissions: await permissions, firstName: org.first_name }
  }
  const roleRes = await fetch(`${API}/api/organisations/${org.id}/my-role`, { headers })
  const me = roleRes.ok ? await roleRes.json() : null
  const roles: string[] = Array.isArray(org.roles) ? org.roles : (me?.roles ?? [])
  return { org, roles: withPlatformAdmin(roles, me?.is_platform_admin), permissions: await permissions, firstName: me?.first_name ?? org.first_name ?? null }
}

/**
 * Resolve the current session's studio + roles. `fresh: true` skips the cache (Settings, which
 * edits the org). Concurrent callers share one request.
 */
export async function getOrgContext(opts: { fresh?: boolean } = {}): Promise<OrgContext> {
  const { data: { session } } = await createClient().auth.getSession()
  if (!session) { clearOrgContext(); return { status: 'signed-out' } }
  const token = session.access_token
  const userId = session.user.id

  if (!opts.fresh && cached?.userId === userId) {
    return { status: 'ok', token, org: cached.org, roles: cached.roles, permissions: cached.permissions, firstName: cached.firstName }
  }

  if (!opts.fresh && !inflight) {
    const stored = readStored(userId)
    if (stored) {
      cached = { userId, ...stored }
      checkStored(token, userId, stored)
      return { status: 'ok', token, ...stored }
    }
  }

  if (!inflight || inflight.userId !== userId || opts.fresh) {
    const promise = fetchOrgAndRoles(token, userId)
    inflight = { userId, promise }
    promise.finally(() => { if (inflight?.promise === promise) inflight = null })
  }
  const result = await inflight.promise
  if (!result) return { status: 'no-org' }
  cached = { userId, ...result }
  writeStored(userId, result)
  return { status: 'ok', token, org: result.org, roles: result.roles, permissions: result.permissions, firstName: result.firstName }
}

/** Drop the cached org/roles — after saving Settings, and on sign-out. */
export function clearOrgContext() {
  cached = null
  inflight = null
  try { localStorage.removeItem(STORE_KEY) } catch { /* storage unavailable */ }
  studiosCache = null
}
