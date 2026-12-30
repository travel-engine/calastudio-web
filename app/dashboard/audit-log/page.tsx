'use client'

import { Fragment, useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getOrgContext } from '@/lib/orgContext'
import Sidebar from '@/app/components/Sidebar'
import Forbidden from '@/app/components/Forbidden'
import { canViewAuditLog } from '@/lib/roles'
import { formatClock, formatShortDate } from '@/lib/dates'
import { History } from 'lucide-react'
import { color, radius, space, tabularNums } from '@/lib/ui/tokens'
import { Button, Card, Chip, EmptyState, PageHeader, controlStyle, type ChipTone } from '@/app/components/admin'
import { sentence, type ActivityEntry } from '@/app/components/ActivityFeed'
import ui from '@/app/components/admin/admin.module.css'
import styles from '@/app/dashboard/dashboard.module.css'

interface AuditEntry {
  id: string
  actor_id: string | null
  actor_name: string | null
  actor_role: string | null
  action: 'create' | 'update' | 'delete' | 'override' | 'system'
  entity_type: string
  entity_id: string
  changes: string | null
  reason: string | null
  created_at: string
  // Activity log fields (spec 08 §8.10a/§8.10b); null on rows the backfill couldn't classify.
  event?: string | null
  kind?: string | null
  channel?: ActivityEntry['channel']
  check_in_method?: ActivityEntry['method']
  actor_type?: ActivityEntry['actor_type']
  source?: string | null
  subject_user_id?: string | null
  subject_name?: string | null
  guest_index?: number | null
  guest_label?: string | null
  entity_label?: string | null
  // The class the row is about, when known (booking, waitlist, payment-for-a-booking rows).
  occurrence_id?: string | null
  session_id?: string | null
  is_override?: boolean
  correlation_id?: string | null
  metadata?: string | null
  // With group=correlation: how many rows the action wrote, this one included.
  group_size?: number
}

function parseJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null
  try { return JSON.parse(raw) as T } catch { return null }
}

// An org-log row in the shape the shared activity sentences read.
function toActivity(e: AuditEntry): ActivityEntry {
  return {
    id: e.id, at: e.created_at, kind: e.kind ?? null, event: e.event ?? null,
    actor_id: e.actor_id, actor_name: e.actor_name, actor_role: e.actor_role,
    actor_type: e.actor_type ?? null, source: e.source ?? null, channel: e.channel ?? null,
    method: e.check_in_method ?? null, subject_user_id: e.subject_user_id ?? null, subject_name: e.subject_name ?? null,
    guest_index: e.guest_index ?? null, guest_label: e.guest_label ?? null,
    entity_type: e.entity_type, entity_id: e.entity_id, entity_label: e.entity_label ?? null,
    occurrence_id: e.occurrence_id ?? null, session_id: e.session_id ?? null,
    details: parseJson(e.changes), metadata: parseJson(e.metadata), reason: e.reason,
  }
}

// Rows with no event (older API) still read as "Updated · Booking".
function WhatHappened({ entry, currency }: { entry: AuditEntry; currency: string }) {
  if (!entry.event && !entry.kind) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <ActionBadge action={effectiveAction(entry)} />
        <span style={{ color: color.ink2 }}>{entityLabel(entry.entity_type)}</span>
      </span>
    )
  }
  return (
    <span style={{ lineHeight: 1.45 }}>
      {sentence(toActivity(entry), currency, 'entity')}
      {entry.is_override && <> <Chip tone="warn">Override</Chip></>}
    </span>
  )
}

interface AuditActor {
  actor_id: string
  actor_name: string | null
  actor_role: string | null
}

const entityTypeLabels: Record<string, string> = {
  session: 'Session',
  session_occurrence: 'Occurrence',
  booking: 'Booking',
  pass_template: 'Pass template',
  member_discount: 'Discount',
  member_pass: 'Member pass',
  membership_template: 'Membership',
  member_membership: 'Member membership',
  organisation: 'Organisation',
  organisation_member: 'Team member',
  teacher_profile: 'Teacher profile',
  payment: 'Payment',
  order: 'Order',
}
// Types not in the list above still read as words: "tax_rate" → "Tax rate".
const entityLabel = (t: string) => entityTypeLabels[t] ?? (t.charAt(0).toUpperCase() + t.slice(1)).replace(/_/g, ' ')

const actionStyles: Record<string, { tone: ChipTone; label: string }> = {
  create: { tone: 'primary', label: 'Created' },
  update: { tone: 'info', label: 'Updated' },
  delete: { tone: 'danger', label: 'Deleted' },
  override: { tone: 'warn', label: 'Override' },
  system: { tone: 'neutral', label: 'System' },
  cancelled: { tone: 'danger', label: 'Cancelled' },
  completed: { tone: 'neutral', label: 'Completed' },
}

// OccurrenceStatus serialises into audit `changes` as its raw enum ordinal (0/1/2) — map that and
// the string form to something readable.
const statusLabels: Record<string, string> = {
  '0': 'Scheduled', '1': 'Cancelled', '2': 'Completed',
  scheduled: 'Scheduled', cancelled: 'Cancelled', completed: 'Completed',
}

// A status change to cancelled/completed reads better as its own badge than a generic "Updated".
function effectiveAction(entry: AuditEntry): string {
  if ((entry.action === 'update' || entry.action === 'override') && entry.changes) {
    try {
      const parsed = JSON.parse(entry.changes) as Record<string, { new: unknown }>
      const status = (statusLabels[String(parsed.status?.new ?? '').toLowerCase()] ?? '').toLowerCase()
      if (status === 'cancelled' || status === 'completed') return status
    } catch { /* fall through */ }
  }
  return entry.action
}

function ActionBadge({ action }: { action: string }) {
  const s = actionStyles[action] ?? { tone: 'neutral' as ChipTone, label: action }
  return <Chip tone={s.tone}>{s.label}</Chip>
}

const roleLabels: Record<string, string> = {
  admin: 'Admin',
  teacher_super: 'Super teacher',
  teacher_general: 'Teacher',
  teacher_basic: 'Basic teacher',
  front_desk: 'Front desk',
  member: 'Member',
}

const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
function formatFieldValue(field: string, v: unknown, timeZone: string | null = null) {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'string' && ISO_DATETIME.test(v)) return `${formatShortDate(v, timeZone)} · ${formatClock(v, timeZone)}`
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (field === 'status' && v !== '') return statusLabels[String(v).toLowerCase()] ?? String(v)
  return String(v)
}

// "booking_window_days" → "Booking window days"
const fieldLabel = (f: string) => { const t = f.replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1) }

function ChangesDiff({ changes, timeZone }: { changes: string; timeZone: string | null }) {
  let parsed: Record<string, { old: unknown; new: unknown }>
  try {
    parsed = JSON.parse(changes)
  } catch {
    return <p style={{ margin: 0, fontSize: 14, color: color.muted }}>{changes}</p>
  }

  const fields = Object.entries(parsed)
  if (fields.length === 0) return null

  return (
    <div style={{ border: `1px solid ${color.border}`, borderRadius: radius.control, overflowX: 'auto' }}>
      <table style={{ width: '100%', minWidth: 480, borderCollapse: 'collapse', fontSize: 14 }}>
        <thead>
          <tr>
            {['Field', 'Before', 'After'].map(h => (
              <th key={h} scope="col" style={{ textAlign: 'left', fontSize: 13, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: color.muted, padding: '8px 14px', borderBottom: `1px solid ${color.border}` }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {fields.map(([field, { old: oldVal, new: newVal }], i) => {
            const td: React.CSSProperties = { padding: '8px 14px', borderBottom: i < fields.length - 1 ? `1px solid ${color.divider}` : 'none', wordBreak: 'break-word', verticalAlign: 'top' }
            return (
              <tr key={field}>
                <td style={{ ...td, fontWeight: 600, color: color.ink2, width: '30%' }}>{fieldLabel(field)}</td>
                <td style={{ ...td, color: color.muted }}>{formatFieldValue(field, oldVal, timeZone)}</td>
                <td style={{ ...td, color: color.ink }}>{formatFieldValue(field, newVal, timeZone)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const filterStyle: React.CSSProperties = { ...controlStyle, width: 'auto', minWidth: 160 }

const PAGE_SIZE = 50

export default function AuditLogPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [orgId, setOrgId] = useState('')
  const [token, setToken] = useState('')
  const [roles, setRoles] = useState<string[]>([])
  const [timeZone, setTimeZone] = useState<string | null>(null)
  const [currency, setCurrency] = useState('')
  const [forbidden, setForbidden] = useState(false)

  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [actors, setActors] = useState<AuditActor[]>([])
  const [actorId, setActorId] = useState('')
  const [entityType, setEntityType] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [expandedId, setExpandedId] = useState('')
  // correlation_id -> the rest of that action's rows, loaded when its "+N related" is opened.
  const [groups, setGroups] = useState<Record<string, AuditEntry[] | 'loading'>>({})
  const [openGroup, setOpenGroup] = useState('')

  const fetchEntries = useCallback(async (org: string, t: string, currentOffset: number, append: boolean) => {
    const params = new URLSearchParams()
    if (actorId) params.set('actor_id', actorId)
    if (entityType) params.set('entity_type', entityType)
    if (from) params.set('from', new Date(from).toISOString())
    if (to) params.set('to', new Date(to + 'T23:59:59').toISOString())
    // One lead row per user action; the rest of its rows load on demand (toggleGroup).
    params.set('group', 'correlation')
    params.set('limit', String(PAGE_SIZE))
    params.set('offset', String(currentOffset))

    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/organisations/${org}/audit-log?${params}`, {
      headers: { Authorization: `Bearer ${t}` }
    })
    if (res.ok) {
      const data: AuditEntry[] = await res.json()
      setEntries(prev => append ? [...prev, ...data] : data)
      setHasMore(data.length === PAGE_SIZE)
    }
  }, [actorId, entityType, from, to])

  useEffect(() => {
    const load = async () => {
      const ctx = await getOrgContext()
      if (ctx.status === 'signed-out') { router.push('/login'); return }
      if (ctx.status === 'no-org') { router.push('/onboarding'); return }

      const t = ctx.token
      setToken(t)
      const org = ctx.org
      setOrgId(org.id)
      setTimeZone(org.timezone ?? null)
      setCurrency(org.currency ?? '')
      const myRoles: string[] = ctx.roles
      setRoles(myRoles)

      if (!canViewAuditLog(myRoles)) {
        setForbidden(true)
        setLoading(false)
        return
      }

      const actorsRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/organisations/${org.id}/audit-log/actors`, {
        headers: { Authorization: `Bearer ${t}` }
      })
      if (actorsRes.ok) {
        // The same person can appear once per role they've acted under — collapse to one row per
        // actor for the filter (it filters by actor_id regardless of role).
        const raw: AuditActor[] = await actorsRes.json()
        const byId = new Map<string, AuditActor>()
        for (const a of raw) if (!byId.has(a.actor_id)) byId.set(a.actor_id, a)
        setActors([...byId.values()])
      }

      await fetchEntries(org.id, t, 0, false)
      setLoading(false)
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  // Re-run the query from the top whenever a filter changes
  useEffect(() => {
    if (loading || forbidden || !orgId) return
    setOffset(0)
    fetchEntries(orgId, token, 0, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actorId, entityType, from, to])

  const loadMore = async () => {
    setLoadingMore(true)
    const nextOffset = offset + PAGE_SIZE
    await fetchEntries(orgId, token, nextOffset, true)
    setOffset(nextOffset)
    setLoadingMore(false)
  }

  const toggleGroup = async (correlationId: string) => {
    if (openGroup === correlationId) { setOpenGroup(''); return }
    setOpenGroup(correlationId)
    if (groups[correlationId]) return
    setGroups(g => ({ ...g, [correlationId]: 'loading' }))
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/organisations/${orgId}/audit-log/groups/${correlationId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const rows: AuditEntry[] = res.ok ? await res.json() : []
      setGroups(g => ({ ...g, [correlationId]: rows }))
    } catch {
      setGroups(g => ({ ...g, [correlationId]: [] }))
    }
  }

  const filtered = !!(actorId || entityType || from || to)

  if (loading) {
    return (
      <div className={styles.shell}>
        <Sidebar active="audit-log" />
        <div className={styles.main} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ color: color.muted }}>Loading…</div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.shell}>
      <Sidebar active="audit-log" roles={roles} />

      <div className={styles.main}>
        {forbidden ? <Forbidden /> : (
          <div style={{ maxWidth: space.pageMaxWidth, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: space.cardGap }}>
            <PageHeader eyebrow="Every change in your studio: who, what and why" title="Activity log" />

            {/* Filters */}
            <div role="group" aria-label="Filters" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <select aria-label="Who" value={actorId} onChange={e => setActorId(e.target.value)} style={filterStyle}>
                <option value="">Everyone</option>
                {actors.map(a => (
                  <option key={a.actor_id} value={a.actor_id}>{a.actor_name ?? 'Unknown'}</option>
                ))}
              </select>
              <select aria-label="What changed" value={entityType} onChange={e => setEntityType(e.target.value)} style={filterStyle}>
                <option value="">All types</option>
                {Object.entries(entityTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
                <input type="date" aria-label="From date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} style={{ ...filterStyle, minWidth: 0 }} />
                <span style={{ color: color.muted, fontSize: 14 }}>to</span>
                <input type="date" aria-label="To date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} style={{ ...filterStyle, minWidth: 0 }} />
              </span>
              {filtered && (
                <button type="button" onClick={() => { setActorId(''); setEntityType(''); setFrom(''); setTo('') }} className={ui.focusable}
                  style={{ background: 'none', border: 0, padding: '10px 4px', fontFamily: 'inherit', fontSize: 15, fontWeight: 600, color: color.primary, cursor: 'pointer' }}>
                  Clear filters
                </button>
              )}
            </div>

            {entries.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<History size={22} strokeWidth={1.8} />}
                  message={filtered ? 'No activity matches these filters. Try widening them.' : "Nothing's been logged yet."}
                />
              </Card>
            ) : (
              <Card style={{ overflow: 'hidden' }} aria-label="Activity">
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', minWidth: 760, borderCollapse: 'collapse', fontSize: 15 }}>
                    <thead>
                      <tr>
                        {['When', 'Who', 'What happened', ''].map((h, i) => (
                          <th key={i} scope="col" style={{
                            textAlign: i === 3 ? 'right' : 'left', fontSize: 13, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase',
                            color: color.muted, padding: '12px 20px', borderBottom: `1px solid ${color.border}`, whiteSpace: 'nowrap',
                          }}>{h || <span className={styles.srOnly}>Details</span>}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((entry, i) => {
                        const isExpanded = expandedId === entry.id
                        const hasDetail = !!entry.changes || !!entry.reason
                        const related = (entry.group_size ?? 1) - 1
                        const groupId = related > 0 ? entry.correlation_id ?? '' : ''
                        const groupOpen = !!groupId && openGroup === groupId
                        const groupRows = groupId ? groups[groupId] : undefined
                        const last = i === entries.length - 1
                        const td: React.CSSProperties = { padding: '12px 20px', borderBottom: last && !isExpanded ? 'none' : `1px solid ${color.divider}`, verticalAlign: 'middle' }
                        return (
                          <Fragment key={entry.id}>
                            <tr>
                              <td style={{ ...td, whiteSpace: 'nowrap', color: color.ink2, ...tabularNums }}>
                                {formatShortDate(entry.created_at, timeZone)} · {formatClock(entry.created_at, timeZone)}
                              </td>
                              <td style={td}>
                                <span style={{ display: 'block', fontWeight: 600 }}>{entry.actor_name ?? 'System'}</span>
                                {entry.actor_role && (
                                  <span style={{ display: 'block', fontSize: 14, color: color.muted }}>{roleLabels[entry.actor_role] ?? entry.actor_role}</span>
                                )}
                              </td>
                              <td style={td}>
                                <WhatHappened entry={entry} currency={currency} />
                                {groupId && (
                                  <button type="button" onClick={() => toggleGroup(groupId)} aria-expanded={groupOpen} className={ui.focusable}
                                    style={{ display: 'block', marginTop: 4, background: 'none', border: 0, padding: 0, fontFamily: 'inherit', fontSize: 14, fontWeight: 600, color: color.primary, cursor: 'pointer' }}>
                                    {groupOpen ? 'Hide related' : `+${related} related`}
                                  </button>
                                )}
                              </td>
                              <td style={{ ...td, textAlign: 'right' }}>
                                {hasDetail && (
                                  <Button size="sm" onClick={() => setExpandedId(isExpanded ? '' : entry.id)} aria-expanded={isExpanded}>
                                    {isExpanded ? 'Hide' : 'Details'}
                                  </Button>
                                )}
                              </td>
                            </tr>
                            {groupOpen && (
                              <tr>
                                <td colSpan={4} style={{ padding: '0 20px 12px 20px', borderBottom: last && !isExpanded ? 'none' : `1px solid ${color.divider}` }}>
                                  {groupRows === 'loading' || !groupRows ? (
                                    <p style={{ margin: 0, fontSize: 14, color: color.muted }}>Loading…</p>
                                  ) : (
                                    <ul style={{ listStyle: 'none', margin: 0, padding: '0 0 0 14px', borderLeft: `2px solid ${color.divider}`, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                      {groupRows.filter(r => r.id !== entry.id).map(r => (
                                        <li key={r.id} style={{ fontSize: 14 }}><WhatHappened entry={r} currency={currency} /></li>
                                      ))}
                                    </ul>
                                  )}
                                </td>
                              </tr>
                            )}
                            {isExpanded && (
                              <tr>
                                <td colSpan={4} style={{ padding: '4px 20px 16px', borderBottom: last ? 'none' : `1px solid ${color.divider}` }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    {entry.reason && (
                                      <div style={{ padding: '10px 14px', background: color.warnBg, borderRadius: radius.control, fontSize: 14, color: color.warnInk }}>
                                        <strong style={{ fontWeight: 600 }}>Reason:</strong> {entry.reason}
                                      </div>
                                    )}
                                    {entry.changes && <ChangesDiff changes={entry.changes} timeZone={timeZone} />}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {hasMore && (
              <div style={{ textAlign: 'center' }}>
                <Button onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more'}</Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
