'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { formatClock, formatShortDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { color, tabularNums } from '@/lib/ui/tokens'
import { Button, Card, Chip, type ChipTone } from '@/app/components/admin'
import ui from '@/app/components/admin/admin.module.css'

// A member's past classes, newest first: whether they came, and what paid for each one (pass,
// membership, card…), with their guests underneath. Reads GET …/members/{id}/bookings/history,
// page by page. No-show isn't stored: a booking still 'confirmed' after the class started is one.

interface HistoryGuest {
  index: number
  label: string
  status: 'confirmed' | 'attended' | 'cancelled'
  attended_at?: string | null
  credits_used?: number | null
}

export interface HistoryItem {
  booking_id: string
  occurrence_id: string | null
  session_name: string | null
  location_name?: string | null
  starts_at: string
  booked_mode?: 'in_person' | 'online'
  status: string
  attended_at?: string | null
  cancelled_at?: string | null
  cancelled_by?: 'self' | 'staff' | 'studio' | null
  payment_type?: string | null
  pass_name?: string | null
  credits_used?: number | null
  credits_refunded?: number | null
  membership_name?: string | null
  amount_paid?: number | null
  currency?: string | null
  refunded_amount?: number | null
  comp_reason?: string | null
  guests?: HistoryGuest[] | null
}

type Filter = 'all' | 'attended' | 'no_show' | 'cancelled'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'attended', label: 'Attended' },
  { key: 'no_show', label: 'No-shows' },
  { key: 'cancelled', label: 'Cancelled' },
]

// Where the member stood for this class. No-show is derived (still confirmed once it started).
function attendance(status: string, startsAt: string, attendedAt: string | null | undefined, timeZone: string | null): { label: string; tone: ChipTone; checked?: boolean } {
  if (status === 'attended') return { label: attendedAt ? `Checked in ${formatClock(attendedAt, timeZone)}` : 'Attended', tone: 'primary', checked: true }
  if (status === 'late_cancel') return { label: 'Late cancel', tone: 'warn' }
  if (status === 'cancelled') return { label: 'Cancelled', tone: 'neutral' }
  if (status === 'no_show' || (status === 'confirmed' && Date.parse(startsAt) <= Date.now())) return { label: 'No-show', tone: 'warn' }
  return { label: 'Booked', tone: 'info' }
}

function creditsText(n: number | null | undefined) {
  return n ? `${n} credit${n === 1 ? '' : 's'}` : ''
}

// What paid for the class, in a few words.
function paidWith(b: HistoryItem, fallbackCurrency: string): string {
  const cur = b.currency || fallbackCurrency
  switch (b.payment_type) {
    case 'pass': {
      const parts = [b.pass_name ?? 'Pass', creditsText(b.credits_used)]
      if (b.credits_refunded) parts.push(`${creditsText(b.credits_refunded)} returned`)
      return parts.filter(Boolean).join(' · ')
    }
    case 'membership': return b.membership_name ?? 'Membership'
    case 'card': {
      const parts = [b.amount_paid != null && cur ? `Card · ${formatMoney(b.amount_paid, cur)}` : 'Card']
      if (b.refunded_amount && cur) parts.push(`${formatMoney(b.refunded_amount, cur)} refunded`)
      return parts.join(' · ')
    }
    case 'manual': return 'Paid to the studio'
    case 'admin_waived': return b.comp_reason ? `Free · ${b.comp_reason}` : 'Free (added by staff)'
    case 'free': return 'Free class'
    default: return ''
  }
}

export default function MemberClassHistory({ api, memberId, timeZone, currency, legacyCount }: {
  api: (path: string, init?: RequestInit) => Promise<Response>
  memberId: string
  timeZone: string | null
  currency: string
  legacyCount?: number | null
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const [items, setItems] = useState<HistoryItem[] | null>(null)
  const [cursor, setCursor] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [failed, setFailed] = useState(false)

  const fetchPage = useCallback(async (f: Filter, after: string | null) => {
    const q = new URLSearchParams({ limit: '25', status: f })
    if (after) q.set('cursor', after)
    const res = await api(`/members/${memberId}/bookings/history?${q}`)
    if (!res.ok) throw new Error(String(res.status))
    const data = await res.json()
    return { rows: (Array.isArray(data) ? data : data.items ?? []) as HistoryItem[], next: (data.next_cursor ?? null) as string | null }
  }, [api, memberId])

  useEffect(() => {
    let active = true
    setItems(null)
    setFailed(false)
    fetchPage(filter, null)
      .then(({ rows, next }) => { if (active) { setItems(rows); setCursor(next) } })
      .catch(() => { if (active) { setFailed(true); setItems([]) } })
    return () => { active = false }
  }, [filter, fetchPage])

  const loadMore = async () => {
    if (!cursor || loadingMore) return
    setLoadingMore(true)
    try {
      const { rows, next } = await fetchPage(filter, cursor)
      setItems(prev => [...(prev ?? []), ...rows])
      setCursor(next)
    } catch {
      setFailed(true)
    } finally {
      setLoadingMore(false)
    }
  }

  const empty = filter === 'all' ? 'No past classes yet.'
    : filter === 'attended' ? 'No attended classes yet.'
      : filter === 'no_show' ? 'No no-shows.' : 'No cancellations.'

  return (
    <Card style={{ overflow: 'hidden' }} aria-labelledby="history-heading">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '18px 20px 12px' }}>
        <h2 id="history-heading" style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Class history</h2>
        <div role="group" aria-label="Show" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {FILTERS.map(f => (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)} className={ui.focusable}
              style={{
                minHeight: 32, padding: '0 12px', borderRadius: 999, fontFamily: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                border: `1px solid ${filter === f.key ? color.primary : color.border}`,
                background: filter === f.key ? color.primarySoft : color.surface,
                color: filter === f.key ? color.primaryInk : color.ink2,
              }}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {items === null ? (
        <p style={{ margin: 0, padding: '4px 20px 18px', fontSize: 15, color: color.muted }}>Loading…</p>
      ) : failed && items.length === 0 ? (
        <p role="alert" style={{ margin: 0, padding: '4px 20px 18px', fontSize: 15, color: color.muted }}>Couldn&apos;t load class history.</p>
      ) : items.length === 0 ? (
        <p style={{ margin: 0, padding: '4px 20px 18px', fontSize: 15, color: color.muted }}>{empty}</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {items.map(b => {
            const a = attendance(b.status, b.starts_at, b.attended_at, timeZone)
            const paid = paidWith(b, currency)
            const meta = [b.booked_mode === 'online' ? 'Online' : b.location_name, paid].filter(Boolean).join(' · ')
            const title = b.session_name ?? 'Class'
            return (
              <li key={b.booking_id} style={{ borderTop: `1px solid ${color.divider}`, padding: '12px 20px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 14, color: color.ink2, ...tabularNums }}>
                      {formatShortDate(b.starts_at, timeZone)}, {formatClock(b.starts_at, timeZone)}
                    </span>
                    {b.occurrence_id ? (
                      <Link href={`/dashboard/occurrences/${b.occurrence_id}`} className={ui.focusable} style={{ fontWeight: 600, color: color.ink, textDecoration: 'none' }}>{title}</Link>
                    ) : <span style={{ fontWeight: 600 }}>{title}</span>}
                    {meta && <span style={{ fontSize: 14, color: color.muted }}>{meta}</span>}
                  </div>
                  <span style={{ flex: 'none' }}>
                    <Chip tone={a.tone}>
                      {a.checked && <Check size={13} strokeWidth={2.5} aria-hidden style={{ marginRight: 4, verticalAlign: '-2px' }} />}
                      {a.label}
                    </Chip>
                  </span>
                </div>
                {(b.guests ?? []).map(g => {
                  const ga = attendance(g.status, b.starts_at, g.attended_at, timeZone)
                  return (
                    <div key={g.index} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 6, paddingLeft: 14, fontSize: 14, color: color.ink2 }}>
                      <span>{g.label}{g.credits_used ? <span style={{ color: color.muted }}> · {creditsText(g.credits_used)}</span> : null}</span>
                      <Chip tone={ga.tone}>
                        {ga.checked && <Check size={13} strokeWidth={2.5} aria-hidden style={{ marginRight: 4, verticalAlign: '-2px' }} />}
                        {ga.label}
                      </Chip>
                    </div>
                  )
                })}
              </li>
            )
          })}
        </ul>
      )}

      {cursor && items && items.length > 0 && (
        <div style={{ padding: '12px 20px', borderTop: `1px solid ${color.divider}` }}>
          <Button size="sm" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Show older classes'}</Button>
        </div>
      )}
      {legacyCount ? (
        <p style={{ margin: 0, padding: '10px 20px 14px', fontSize: 13, color: color.muted, borderTop: `1px solid ${color.divider}` }}>
          Plus {legacyCount} {legacyCount === 1 ? 'class' : 'classes'} before CalaStudio (only the number was imported).
        </p>
      ) : null}
    </Card>
  )
}
