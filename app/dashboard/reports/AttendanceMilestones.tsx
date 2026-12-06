'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import { color, tabularNums } from '@/lib/ui/tokens'
import { formatShortDate, formatWhen } from '@/lib/dates'
import ui from '@/app/components/admin/admin.module.css'
import { type OrgCtx, type Range, useReport, num, Panel, ReportState, rangeLabel } from './lib'
import styles from './reports.module.css'

// Attendance leaderboard + milestones (GET …/reports/attendance-milestones). Lifetime totals include
// classes imported from before CalaStudio. The API ranks, picks the milestone step and finds the
// booked class where each member would reach their next milestone; this only lays it out.

interface Leader { member_id: string; name: string; total: number; legacy: number; in_range: number; last_attended_at: string | null; rank: number }
interface RangeLeader { member_id: string; name: string; in_range: number; total: number; rank: number }
interface Approaching {
  member_id: string; name: string; total: number; next_milestone: number; to_go: number
  reach_class: { occurrence_id: string; session_name: string; starts_at: string } | null
}
interface Reached { member_id: string; name: string; milestone: number; total: number; reached_at: string; occurrence_id: string; session_name: string }
interface MilestonesReport { every: number; leaders: Leader[]; leaders_in_range: RangeLeader[]; approaching: Approaching[]; recently_reached: Reached[] }

const SHORT_LIST = 10
// Only fold the list when there are clearly more to see (no "Show top 11").
const FOLD_OVER = 15
const GOLD = '#E0A526'

const memberLink = (id: string, name: string) => (
  <Link href={`/dashboard/members/${id}`} className={ui.focusable} style={{ color: color.ink, fontWeight: 600, textDecoration: 'none' }}>{name}</Link>
)
const classLink = (id: string, name: string) => (
  <Link href={`/dashboard/occurrences/${id}`} className={ui.focusable} style={{ color: color.ink2, textDecoration: 'underline', textUnderlineOffset: 2 }}>{name}</Link>
)
const classes = (n: number) => `${num(n)} ${n === 1 ? 'class' : 'classes'}`

const rowStyle: React.CSSProperties = { display: 'flex', alignItems: 'baseline', gap: 12, padding: '10px 20px', borderTop: `1px solid ${color.divider}` }
const mutedLine: React.CSSProperties = { fontSize: 14, color: color.muted }
const emptyStyle: React.CSSProperties = { margin: 0, padding: '8px 20px 20px', color: color.muted, fontSize: 14 }

export default function AttendanceMilestones({ ctx, range }: { ctx: OrgCtx; range: Range }) {
  const { data, error, loading } = useReport<MilestonesReport>(ctx, '/reports/attendance-milestones', range, '&limit=50')
  const [mode, setMode] = useState<'all' | 'range'>('all')
  const [showAll, setShowAll] = useState(false)

  const state = ReportState({ loading, error })
  if (state) return state
  if (!data) return null

  const rows = mode === 'all'
    ? data.leaders.map(l => ({ id: l.member_id, name: l.name, rank: l.rank, value: l.total, sub: l.legacy > 0 ? `incl. ${num(l.legacy)} before CalaStudio` : null }))
    : data.leaders_in_range.map(l => ({ id: l.member_id, name: l.name, rank: l.rank, value: l.in_range, sub: `${classes(l.total)} in all` }))
  const folds = rows.length > FOLD_OVER
  const shown = showAll || !folds ? rows : rows.slice(0, SHORT_LIST)

  const toggle = (
    <div role="group" aria-label="Leaderboard period" style={{ display: 'flex', gap: 6 }}>
      {([['all', 'All time'], ['range', rangeLabel(range)]] as const).map(([key, label]) => (
        <button key={key} type="button" aria-pressed={mode === key} onClick={() => { setMode(key); setShowAll(false) }} className={ui.focusable}
          style={{
            minHeight: 32, padding: '0 12px', borderRadius: 999, fontFamily: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            border: `1px solid ${mode === key ? color.primary : color.border}`,
            background: mode === key ? color.primarySoft : color.surface,
            color: mode === key ? color.primaryInk : color.ink2,
          }}>
          {label}
        </button>
      ))}
    </div>
  )

  return (
    <>
      <Panel title="Attendance leaderboard" subtitle="Classes attended" right={toggle} flush>
        {rows.length === 0 ? (
          <p style={emptyStyle}>{mode === 'all' ? 'No classes attended yet.' : 'No classes attended in this range.'}</p>
        ) : (
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {shown.map(r => (
              <li key={r.id} style={rowStyle}>
                <span style={{ width: 28, flex: 'none', textAlign: 'right', fontWeight: 600, color: r.rank <= 3 ? GOLD : color.muted, ...tabularNums }}>{r.rank}</span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {memberLink(r.id, r.name)}
                  {r.sub && <span style={mutedLine}>{r.sub}</span>}
                </span>
                <span style={{ fontWeight: 600, fontSize: 17, ...tabularNums }}>{num(r.value)}</span>
              </li>
            ))}
          </ol>
        )}
        {folds && (
          <div style={{ padding: '10px 20px 14px', borderTop: `1px solid ${color.divider}` }}>
            <button type="button" onClick={() => setShowAll(v => !v)} className={ui.focusable}
              style={{ background: 'none', border: 'none', padding: 0, fontFamily: 'inherit', fontSize: 14, fontWeight: 600, color: color.primaryInk, cursor: 'pointer' }}>
              {showAll ? 'Show top 10' : `Show top ${rows.length}`}
            </button>
          </div>
        )}
      </Panel>

      <div className={styles.cols2}>
        <Panel title="Coming up on a milestone" subtitle={`Within 10 classes of a multiple of ${data.every}`} flush>
          {data.approaching.length === 0 ? <p style={emptyStyle}>No one is close to a milestone right now.</p> : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {data.approaching.map(a => (
                <li key={a.member_id} style={{ ...rowStyle, flexDirection: 'column', gap: 2 }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%' }}>
                    {memberLink(a.member_id, a.name)}
                    <span style={{ fontWeight: 600, whiteSpace: 'nowrap', ...tabularNums }}>{num(a.to_go)} to {num(a.next_milestone)}</span>
                  </span>
                  <span style={mutedLine}>
                    {classes(a.total)} so far · {a.reach_class
                      ? <>reaches {num(a.next_milestone)} at {classLink(a.reach_class.occurrence_id, a.reach_class.session_name)}, {formatWhen(a.reach_class.starts_at)}</>
                      : 'not booked that far ahead yet'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recently reached" subtitle="Last 30 days" flush>
          {data.recently_reached.length === 0 ? <p style={emptyStyle}>No milestones reached in the last 30 days.</p> : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {data.recently_reached.map(r => (
                <li key={`${r.member_id}-${r.milestone}`} style={{ ...rowStyle, flexDirection: 'column', gap: 2 }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%' }}>
                    {memberLink(r.member_id, r.name)}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, whiteSpace: 'nowrap', ...tabularNums }}>
                      <Sparkles size={15} strokeWidth={2} fill="currentColor" aria-hidden style={{ color: GOLD }} />
                      {num(r.milestone)}
                    </span>
                  </span>
                  <span style={mutedLine}>
                    {classLink(r.occurrence_id, r.session_name)}, {formatShortDate(r.reached_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}
