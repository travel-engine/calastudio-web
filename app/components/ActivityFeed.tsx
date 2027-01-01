'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { formatClock, formatShortDate, dayKey } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { dateOnlyLabel } from '@/lib/memberships'
import { color, radius, tabularNums } from '@/lib/ui/tokens'
import { Button, cardStyle } from '@/app/components/admin'
import { ChangesDetail } from '@/app/components/EntityActivity'
import ui from '@/app/components/admin/admin.module.css'

// The activity log as plain sentences: who did what to whom, and how. One item shape serves the
// class feed (GET …/occurrences/{id}/activity, see ClassActivity) and the entity feed
// (GET …/activity?entity_type=&entity_id=), spec 08 §8.10a/§8.10b. Class events carry a short
// `kind`; everything else is named by its namespaced `event` (pass.credits_adjusted, member.updated,
// …). An event without a sentence yet still shows, under a generic one built from its name and label.

export interface ActivityEntry {
  id: string
  at: string
  kind: string | null
  event: string | null
  actor_id: string | null
  actor_name: string | null
  actor_role: string | null
  actor_type: 'staff' | 'member' | 'system' | 'stripe' | 'kiosk' | null
  source: string | null
  channel: 'self_service' | 'staff' | 'system' | null
  method: 'staff_roster' | 'booking_qr' | 'self_qr' | 'kiosk' | null
  subject_user_id: string | null
  subject_name: string | null
  guest_index: number | null
  guest_label: string | null
  entity_type: string | null
  entity_id: string | null
  entity_label: string | null
  // The class a row is about (booking, waitlist, payment-for-a-booking rows); newer API only.
  occurrence_id?: string | null
  session_id?: string | null
  details: Record<string, { old: unknown; new: unknown }> | null
  metadata: Record<string, unknown> | null
  reason: string | null
}

const ROLE: Record<string, string> = {
  admin: 'Admin', teacher_super: 'Senior teacher', teacher_general: 'Teacher', teacher_basic: 'Teacher',
  front_desk: 'Front desk', member: 'Member',
}

// How someone was checked in. Only the roster exists today; the others are planned.
const METHOD: Record<string, string> = {
  staff_roster: 'roster', booking_qr: 'booking QR', self_qr: 'wall QR', kiosk: 'kiosk',
}

// Where a change came from, when it wasn't simply someone on the dashboard.
const SOURCE: Record<string, string> = {
  member_site: 'member site', job: 'automatic', stripe_webhook: 'Stripe', kiosk: 'kiosk', qr: 'QR',
}

// details.status.new is the PascalCase name ("Frozen"); rows written before backend PR #53 hold
// the enum number instead.
const PASS_STATUS: Record<string, string> = {
  active: 'active', low: 'running low', frozen: 'frozen', expired: 'expired', exhausted: 'used up', refunded: 'refunded',
  '0': 'active', '1': 'running low', '2': 'frozen', '3': 'expired', '4': 'used up', '5': 'refunded',
}

const b = (s: ReactNode) => <strong style={{ fontWeight: 600 }}>{s}</strong>

// Names in a sentence open their record: the member, the class (occurrence) or the class template.
// `links` is off where the viewer can't open member records.
const linkTo = (node: ReactNode, href: string | null) =>
  href ? <Link href={href} className={`${ui.inlineLink} ${ui.focusable}`}>{node}</Link> : node
const memberHref = (e: ActivityEntry, links: boolean) =>
  links && e.subject_user_id ? `/dashboard/members/${e.subject_user_id}` : null
const occurrenceIdOf = (e: ActivityEntry) =>
  e.occurrence_id ?? (e.entity_type === 'session_occurrence' ? e.entity_id : null)
const sessionIdOf = (e: ActivityEntry) =>
  e.session_id ?? (e.entity_type === 'session' ? e.entity_id : null)

// Events whose `details` diff is worth opening: edits to a thing's fields. Booking rows carry
// payment bookkeeping there instead, which the sentence already covers.
const DIFF_KINDS = new Set(['class_edited', 'class_rescheduled'])
const DIFF_NAMESPACES = new Set(['member', 'pass', 'pass_template', 'member_discount', 'session', 'settings', 'billing', 'teacher_page', 'membership_template', 'membership'])
function showsDiff(e: ActivityEntry) {
  if (!e.details || Object.keys(e.details).length === 0) return false
  if (e.kind) return DIFF_KINDS.has(e.kind)
  return DIFF_NAMESPACES.has((e.event ?? '').split('.')[0])
}

// On a member's or pass's page a class event needs to say which class: the booking / occurrence
// label, minus the member's name it starts with ("Ann Lee · Flow · Sat 24 Oct" → "Flow · Sat 24 Oct").
function classLabel(e: ActivityEntry) {
  const t = e.entity_type ?? ''
  if (!e.entity_label || !(t === 'booking' || t === 'session_occurrence' || t.startsWith('waitlist'))) return null
  const prefix = e.subject_name ? `${e.subject_name} · ` : ''
  return prefix && e.entity_label.startsWith(prefix) ? e.entity_label.slice(prefix.length) : e.entity_label
}

function classSentence(e: ActivityEntry, currency: string, links: boolean): ReactNode {
  const actor = b(e.actor_name ?? 'System')
  const member = linkTo(b(e.subject_name ?? 'A member'), memberHref(e, links))
  const guest = <>{b(e.guest_label ?? 'A guest')} ({linkTo(e.subject_name ?? 'a member', memberHref(e, links))}&apos;s booking)</>
  const self = e.channel === 'self_service'
  const system = e.channel === 'system' || !e.actor_name
  const studioCancel = e.details?.cancellation_reason?.new === 'StudioCancel'
  const refund = e.details?.refunded_amount?.new
  const credits = e.details?.credits_refunded?.new

  switch (e.kind) {
    case 'class_created': return <>{actor} created the class</>
    case 'class_edited': return <>{actor} edited the class</>
    case 'class_rescheduled': return <>{actor} rescheduled the class</>
    case 'class_cancelled': return <>{actor} cancelled the class</>
    case 'booked':
      if (e.channel === 'system') return <>{member}&apos;s booking was made</>
      return self ? <>{member} booked</> : <>{actor} added {member}</>
    case 'booking_cancelled':
      if (studioCancel) return <>{member}&apos;s booking was cancelled with the class</>
      return self ? <>{member} cancelled their booking</> : <>{actor} cancelled {member}&apos;s booking</>
    case 'late_cancelled':
      return self ? <>{member} cancelled late</> : <>{actor} cancelled {member}&apos;s booking (late)</>
    case 'guest_cancelled': return <>{actor} cancelled {guest}</>
    case 'checked_in': return self ? <>{member} checked themselves in</> : <>{actor} checked in {member}</>
    case 'check_in_undone': return <>{actor} undid {member}&apos;s check-in</>
    case 'guest_checked_in': return <>{actor} checked in {guest}</>
    case 'guest_check_in_undone': return <>{actor} undid the check-in for {guest}</>
    case 'waitlist_joined': return <>{member} joined the waitlist</>
    case 'waitlist_left': return <>{member} left the waitlist</>
    case 'waitlist_claimed': return <>{member} took a spot from the waitlist</>
    case 'waitlist_auto_booked': return <>{member} was booked in from the waitlist automatically</>
    case 'waitlist_promoted': return <>{member} was offered a spot from the waitlist</>
    case 'waitlist_expired': return <>{member}&apos;s waitlist offer expired</>
    case 'waitlist_dead_zone': return <>{member}&apos;s waitlist place lapsed close to class time</>
    case 'refunded': {
      const amount = typeof refund === 'number' ? ` ${formatMoney(refund, currency)}` : ''
      return system ? <>{member} was refunded{amount} automatically</> : <>{actor} refunded {member}{amount}</>
    }
    case 'credit_refunded': {
      const n = typeof credits === 'number' ? credits : null
      return <>{actor} returned {n === null ? 'credits' : `${n} credit${n === 1 ? '' : 's'}`} to {member}</>
    }
    default:
      return <>{actor} {(e.kind ?? 'made a change').replace(/_/g, ' ')}{e.subject_name ? <> · {member}</> : null}</>
  }
}

// Everything that isn't a class event, by namespaced event (catalogue: spec 08 §8.10b).
function eventSentence(e: ActivityEntry, currency: string, links: boolean): ReactNode {
  const actor = b(e.actor_name ?? (e.actor_type === 'stripe' ? 'Stripe' : 'System'))
  const member = linkTo(b(e.subject_name ?? 'A member'), memberHref(e, links))
  // A teacher page's subject is a teacher, who may have no member record to open.
  const person = b(e.subject_name ?? 'A member')
  const label = e.entity_label ? b(e.entity_label) : null
  // A class template's name opens the class (not once it's deleted).
  const sid = sessionIdOf(e)
  const cls = label && sid ? linkTo(label, `/dashboard/sessions/${sid}`) : label
  const self = e.actor_type === 'member'
  const system = e.actor_type === 'system' || e.actor_type === 'stripe' || !e.actor_name
  const status = e.details?.status?.new

  switch (e.event) {
    // Passes: the label is the pass's name.
    // Staff issue passes by hand; anything else is a purchase (the Stripe webhook issues it, as system).
    case 'pass.issued': return e.actor_type === 'staff' ? <>{actor} gave {member} {label ?? 'a pass'}</> : <>{member} bought {label ?? 'a pass'}</>
    case 'pass.credits_adjusted': {
      const before = e.details?.credits_remaining?.old
      const after = e.details?.credits_remaining?.new
      const delta = typeof before === 'number' && typeof after === 'number' ? after - before : null
      const what = delta === null ? 'adjusted the credits on' : `${delta > 0 ? 'added' : 'removed'} ${Math.abs(delta)} credit${Math.abs(delta) === 1 ? '' : 's'} ${delta > 0 ? 'to' : 'from'}`
      return <>{actor} {what} {label ?? 'a pass'}</>
    }
    case 'pass.status_changed': {
      const key = typeof status === 'string' || typeof status === 'number' ? String(status).toLowerCase() : null
      const word = key ? PASS_STATUS[key] ?? key : null
      const pass = label ?? 'a pass'
      if (system) return word ? <>{label ?? 'A pass'} is now {word}</> : <>{label ?? 'A pass'} changed status</>
      if (word === 'frozen') return <>{actor} froze {pass}</>
      return word ? <>{actor} set {pass} to {word}</> : <>{actor} changed the status of {pass}</>
    }
    case 'pass.expired': return <>{label ?? 'A pass'} expired</>
    case 'pass.refunded_voided': return <>{actor} refunded and cancelled {label ?? 'a pass'}</>

    // Payments: the label is "AUD 25.00 · credit card" (or "Payment" without financial access).
    case 'payment.created': return self ? <>{member} started a payment: {label}</> : <>{actor} started a payment: {label}</>
    case 'payment.recorded': return <>{actor} recorded a payment: {label}</>
    case 'payment.succeeded': return <>Payment received: {label}</>
    case 'payment.failed': return <>A payment failed: {label}</>
    // The nightly job closes checkouts that were started and never paid (Pending → Cancelled).
    case 'payment.cancelled': return e.source === 'job' || e.details?.status?.old === 'Pending'
      ? <>Unfinished checkout closed, not paid: {label}</>
      : <>{actor} cancelled a payment: {label}</>
    case 'payment.refunded': return system ? <>Refunded automatically: {label}</> : <>{actor} refunded {label}</>

    // The member's own record.
    case 'member.added': return self ? <>{member} signed up</> : <>{actor} added {member} as a member</>
    case 'member.updated': return self ? <>{member} updated their details</> : <>{actor} updated {member}&apos;s details</>
    case 'member.roles_changed': return <>{actor} changed {member}&apos;s roles</>
    case 'member.waiver_accepted': return <>{member} accepted the waiver</>
    case 'member.removed': return <>{actor} removed {member} from the studio</>

    case 'pass_template.created': return <>{actor} created the pass {label}</>
    case 'pass_template.updated': return <>{actor} edited the pass {label}</>
    case 'pass_template.deleted': return <>{actor} deleted the pass {label}</>
    case 'member_discount.created': return <>{actor} created the discount {label}</>
    case 'member_discount.updated': return <>{actor} edited the discount {label}</>
    case 'member_discount.deleted': return <>{actor} deleted the discount {label}</>
    // Membership plans: the label is the plan's name.
    case 'membership_template.created': return <>{actor} created the membership {label}</>
    case 'membership_template.updated': return <>{actor} edited the membership {label}</>
    case 'membership_template.price_changed': {
      const before = e.details?.price?.old
      const after = e.details?.price?.new
      const cur = currency
      const change = typeof before === 'number' && typeof after === 'number'
        ? <> from {formatMoney(before, cur)} to {formatMoney(after, cur)}</> : null
      const who = e.metadata?.apply_to === 'existing' ? ' (existing members too)' : e.metadata?.apply_to === 'new_only' ? ' (new members only)' : ''
      return <>{actor} changed the price of {label ?? 'a membership'}{change}{who}</>
    }
    case 'membership_template.deactivated': return <>{actor} hid the membership {label}</>
    case 'membership_template.reactivated': return <>{actor} put the membership {label} back on sale</>
    // A member's membership: the label is the plan's name, the subject is the member.
    case 'membership.purchased': return <>{member} joined {label ?? 'a membership'}</>
    case 'membership.comped': {
      const periods = e.metadata?.periods
      const n = typeof periods === 'number' && periods > 1 ? ` for ${periods} periods` : ''
      return <>{actor} gave {member} {label ?? 'a membership'} free{n}</>
    }
    case 'membership.started': return <>{member}&apos;s {label ?? 'membership'} started</>
    case 'membership.renewed': {
      const amount = typeof e.metadata?.amount === 'number' ? <> ({formatMoney(e.metadata.amount, currency)})</> : null
      return <>{member}&apos;s {label ?? 'membership'} {e.metadata?.held ? 'continued on hold' : 'renewed'}{amount}</>
    }
    case 'membership.hold_scheduled': {
      const periods = typeof e.metadata?.periods === 'number' ? e.metadata.periods : null
      const range = typeof e.metadata?.start_date === 'string' && typeof e.metadata?.end_date === 'string'
        ? <> from {dateOnlyLabel(e.metadata.start_date)} to {dateOnlyLabel(e.metadata.end_date)}</> : null
      const fee = typeof e.metadata?.fee === 'number' && e.metadata.fee > 0 ? <>, {formatMoney(e.metadata.fee, currency)} per period</> : null
      const waived = e.metadata?.limits_waived ? ' (limit waived)' : ''
      const cancelled = typeof e.metadata?.cancelled_bookings === 'number' && e.metadata.cancelled_bookings > 0
        ? `; ${e.metadata.cancelled_bookings} booking${e.metadata.cancelled_bookings === 1 ? '' : 's'} cancelled` : ''
      const what = <>{label ?? 'membership'} on hold{periods ? ` for ${periods} period${periods === 1 ? '' : 's'}` : ''}{range}{fee}{waived}{cancelled}</>
      return self ? <>{member} put their {what}</> : <>{actor} put {member}&apos;s {what}</>
    }
    case 'membership.hold_ended_early': return self ? <>{member} ended their hold early</> : <>{actor} ended {member}&apos;s hold early</>
    case 'membership.hold_cancelled': return self ? <>{member} removed their planned hold</> : <>{actor} removed {member}&apos;s planned hold</>
    case 'membership.recovered': {
      const amount = typeof e.metadata?.amount === 'number' ? <> {formatMoney(e.metadata.amount, currency)}</> : null
      return <>{member} paid the overdue{amount} on {label ?? 'their membership'}</>
    }
    case 'membership.payment_failed': {
      const attempt = e.metadata?.attempt
      return <>Renewal payment failed on {member}&apos;s {label ?? 'membership'}{typeof attempt === 'number' && attempt > 1 ? <> (attempt {attempt})</> : null}</>
    }
    case 'membership.cancel_scheduled': {
      const n = e.metadata?.notice_periods
      const amt = e.metadata?.notice_amount
      const notice = typeof n === 'number' && n > 0
        ? <> with {n} period{n === 1 ? '' : 's'}&apos; notice{typeof amt === 'number' && amt > 0 ? <> ({formatMoney(amt, currency)} charged)</> : null}</> : null
      return self || e.metadata?.reason === 'member'
        ? <>{member} cancelled {label ?? 'their membership'}{notice ?? ' from the end of the period'}</>
        : <>{actor} set {member}&apos;s {label ?? 'membership'} to end{notice ?? ' at the end of the period'}</>
    }
    case 'membership.cancel_undone': return <>{member} undid cancelling {label ?? 'their membership'}</>
    case 'membership.cancelled': {
      const reason = e.metadata?.reason
      const refund = typeof e.metadata?.refund_amount === 'number' && e.metadata.refund_amount > 0
        ? <>, refunded {formatMoney(e.metadata.refund_amount, currency)}</> : null
      if (e.metadata?.scheduled) return <>{member}&apos;s {label ?? 'membership'} ended as scheduled</>
      if (reason === 'payment_failed') return <>{member}&apos;s {label ?? 'membership'} was cancelled after the last payment retry failed</>
      if (reason === 'member') return <>{member} cancelled {label ?? 'their membership'}{refund}</>
      return <>{actor} cancelled {member}&apos;s {label ?? 'membership'}{refund}</>
    }
    case 'membership.expired': return <>{member}&apos;s {label ?? 'membership'} ended</>
    case 'membership.price_changed': {
      const before = e.metadata?.old
      const after = e.metadata?.new
      const change = typeof before === 'number' && typeof after === 'number'
        ? <> from {formatMoney(before, currency)} to {formatMoney(after, currency)}</> : null
      const from = typeof e.metadata?.effective_from === 'string' ? <>, from {dateOnlyLabel(e.metadata.effective_from)}</> : null
      return e.metadata?.source === 'template'
        ? <>{member}&apos;s price on {label ?? 'their membership'} changed{change}{from} (plan price change)</>
        : <>{actor} changed {member}&apos;s price on {label ?? 'their membership'}{change}{from}</>
    }

    case 'session.created': return <>{actor} created {cls ?? 'a class'}</>
    case 'session.updated': return <>{actor} edited {cls ?? 'a class'}</>
    case 'session.deleted': return <>{actor} deleted {label ?? 'a class'}</>
    case 'session.occurrences_generated': return <>{cls ?? 'A class'}: new dates added to the timetable</>
    case 'session.pricing_updated': {
      // The row is on session_pricing_access, labelled "{session} pricing".
      const name = e.entity_label?.replace(/ pricing$/, '')
      const named = name ? linkTo(b(name), e.session_id ? `/dashboard/sessions/${e.session_id}` : null) : null
      return <>{actor} changed which passes {named ?? 'a class'} accepts</>
    }

    // Teacher pages: the label (and subject) is the teacher.
    case 'teacher_page.created': return <>{actor} created {person}&apos;s teacher page</>
    case 'teacher_page.updated': {
      const published = e.details?.is_page_published?.new
      if (published === true) return <>{actor} published {person}&apos;s teacher page</>
      if (published === false) return <>{actor} unpublished {person}&apos;s teacher page</>
      return <>{actor} edited {person}&apos;s teacher page</>
    }
    case 'teacher_page.slug_changed': return <>{actor} changed the web address of {person}&apos;s teacher page</>

    // Studio-wide.
    case 'studio.created': return <>{actor} created the studio{label ? <> {label}</> : null}</>
    case 'settings.updated': return <>{actor} changed the studio settings</>
    case 'settings.stripe_connected': return <>{actor} connected Stripe</>
    case 'settings.stripe_disconnected': return <>{actor} disconnected Stripe</>
    case 'settings.waiver_updated': return <>{actor} updated the liability waiver</>
    case 'settings.tax_rate_changed': return <>{actor} changed the tax rates</>
    case 'billing.plan_changed': return <>{actor} changed the CalaStudio plan</>
    case 'billing.updated': return <>{actor} updated CalaStudio billing</>
  }

  // Generic: "{actor} {verb} {label}", from the event's own name.
  const [ns = '', verb = 'changed'] = (e.event ?? '').split('.')
  const what = label ?? (ns ? <>a {ns.replace(/_/g, ' ')}</> : 'something')
  return <>{actor} {verb.replace(/_/g, ' ')} {what}</>
}

export function sentence(e: ActivityEntry, currency: string, context: 'class' | 'entity', links = true): ReactNode {
  if (!e.kind) return eventSentence(e, currency, links)
  const s = classSentence(e, currency, links)
  const where = context === 'entity' ? classLabel(e) : null
  if (!where) return s
  const occ = occurrenceIdOf(e)
  return <>{s} · <span style={{ color: color.ink2 }}>{linkTo(where, occ ? `/dashboard/occurrences/${occ}` : null)}</span></>
}

// The list itself: one row per event, newest first, with Details for reasons and field diffs.
export function ActivityItems({ entries, currency, timeZone, context, links = true }: {
  entries: ActivityEntry[]; currency: string; timeZone: string | null; context: 'class' | 'entity'
  // Off for viewers who can't open member records (canViewMembers).
  links?: boolean
}) {
  const [expandedId, setExpandedId] = useState('')
  const today = dayKey(new Date().toISOString(), timeZone)

  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {entries.map((e, i) => {
        const diff = showsDiff(e)
        const hasDetail = !!e.reason || diff
        const expanded = expandedId === e.id
        const role = e.actor_role ? ROLE[e.actor_role] ?? e.actor_role : null
        const how = e.method ? METHOD[e.method] ?? e.method : null
        const from = !how && e.source ? SOURCE[e.source] ?? null : null
        const when = dayKey(e.at, timeZone) === today
          ? formatClock(e.at, timeZone)
          : `${formatShortDate(e.at, timeZone)} · ${formatClock(e.at, timeZone)}`
        return (
          <li key={e.id} style={{ padding: '12px 20px', borderTop: i ? `1px solid ${color.divider}` : 'none' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ flex: '0 0 auto', minWidth: 72, fontSize: 14, color: color.muted, ...tabularNums }}>{when}</span>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <div style={{ fontSize: 15, lineHeight: 1.45 }}>{sentence(e, currency, context, links)}</div>
                {(role || how || from) && (
                  <div style={{ fontSize: 13, color: color.muted, marginTop: 2 }}>
                    {[role, how && `via ${how}`, from && `via ${from}`].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>
              {hasDetail && (
                <Button size="sm" onClick={() => setExpandedId(expanded ? '' : e.id)} aria-expanded={expanded}>
                  {expanded ? 'Hide' : 'Details'}
                </Button>
              )}
            </div>
            {expanded && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                {e.reason && (
                  <div style={{ padding: '10px 14px', background: color.warnBg, borderRadius: radius.control, fontSize: 14, color: color.warnInk }}>
                    <strong style={{ fontWeight: 600 }}>Reason:</strong> {e.reason}
                  </div>
                )}
                {diff && <ChangesDetail changes={JSON.stringify(e.details)} timeZone={timeZone} />}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

const PAGE = 25

// Everything linked to one record (a member, a pass, a payment, …), newest first, 25 at a time.
// Admin and teacher_super only (canViewEntityActivity).
export default function ActivityFeed({ orgId, token, entityType, entityId, currency, timeZone = null, refreshKey = 0, noun, embedded = false, description }: {
  orgId: string; token: string; entityType: string; entityId: string; currency: string
  timeZone?: string | null; refreshKey?: number; noun: string
  description?: string // the card's subtitle; defaults to the member-page wording
  // Embedded: no card, no Show/Hide; for a panel that's already been opened (a pass's history).
  embedded?: boolean
}) {
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null)
  const [more, setMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(embedded)

  const fetchPage = useCallback(async (offset: number) => {
    const params = new URLSearchParams({ entity_type: entityType, entity_id: entityId, limit: String(PAGE), offset: String(offset) })
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/organisations/${orgId}/activity?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new Error(String(res.status))
    const data = await res.json()
    return Array.isArray(data) ? data as ActivityEntry[] : []
  }, [orgId, token, entityType, entityId])

  // refreshKey lets the page re-pull after it changes something (issues a pass, adjusts credits).
  useEffect(() => {
    if (!orgId || !token || !entityId) return
    let cancelled = false
    fetchPage(0)
      .then(rows => { if (!cancelled) { setFailed(false); setEntries(rows); setMore(rows.length === PAGE) } })
      .catch(() => { if (!cancelled) { setFailed(true); setEntries([]); setMore(false) } })
    return () => { cancelled = true }
  }, [orgId, token, entityId, fetchPage, refreshKey])

  const loadMore = async () => {
    if (!entries || loadingMore) return
    setLoadingMore(true)
    try {
      const rows = await fetchPage(entries.length)
      setEntries(prev => [...(prev ?? []), ...rows])
      setMore(rows.length === PAGE)
    } catch {
      setMore(false)
    } finally {
      setLoadingMore(false)
    }
  }

  const count = entries?.length ?? 0
  const status = entries === null ? 'Loading…'
    : failed ? `Couldn't load this ${noun}'s activity.`
    : count === 0 ? `Nothing recorded for this ${noun} yet.`
    : null

  const list = count > 0 && (
    <>
      <ActivityItems entries={entries!} currency={currency} timeZone={timeZone} context="entity" />
      {more && (
        <div style={{ padding: '10px 20px 14px', borderTop: `1px solid ${color.divider}` }}>
          <Button size="sm" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Show older'}</Button>
        </div>
      )}
    </>
  )

  if (embedded) {
    return status
      ? <p style={{ margin: 0, fontSize: 14, color: color.muted }}>{status}</p>
      : <div style={{ border: `1px solid ${color.divider}`, borderRadius: radius.control, overflow: 'hidden' }}>{list}</div>
  }

  const headingId = `activity-${entityType}-${entityId}`
  return (
    <section aria-labelledby={headingId} style={{ ...cardStyle, overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '18px 20px' }}>
        <div>
          <h2 id={headingId} style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Activity</h2>
          <p style={{ margin: '4px 0 0', fontSize: 14, color: color.muted }}>
            {status ?? description ?? `Bookings, check-ins, passes, payments and changes, and who made them.`}
          </p>
        </div>
        {count > 0 && <Button size="sm" onClick={() => setOpen(o => !o)} aria-expanded={open}>{open ? 'Hide' : 'Show'}</Button>}
      </div>
      {open && list && <div style={{ borderTop: `1px solid ${color.border}` }}>{list}</div>}
    </section>
  )
}
