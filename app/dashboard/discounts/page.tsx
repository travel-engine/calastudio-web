'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, BadgePercent, Plus } from 'lucide-react'
import Sidebar from '@/app/components/Sidebar'
import Forbidden from '@/app/components/Forbidden'
import { Button, Card, Chip, EmptyState, Modal, PageHeader, Toggle, alertStyle, buttonStyle } from '@/app/components/admin'
import ui from '@/app/components/admin/admin.module.css'
import styles from '@/app/dashboard/dashboard.module.css'
import { getOrgContext } from '@/lib/orgContext'
import { canManageDiscounts, canViewDiscounts } from '@/lib/roles'
import { discountWho, discountResult, type DiscountSettings, type MemberDiscount } from '@/lib/discounts'
import { formatMoney } from '@/lib/money'
import { color, space } from '@/lib/ui/tokens'
import DiscountModal from './DiscountModal'
import CombineCard from './CombineCard'

// Revenue → Discounts: the one place member discounts are set (spec 05 §5.5). The API decides
// which one a member gets; this page only edits the list and how discounts combine.

interface Pass { id: string; name: string }

export default function DiscountsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [ctx, setCtx] = useState<{ orgId: string; token: string; currency: string; roles: string[] } | null>(null)
  const [discounts, setDiscounts] = useState<MemberDiscount[]>([])
  const [passes, setPasses] = useState<Pass[]>([])
  const [rounding, setRounding] = useState<{ step: number; mode: string } | null>(null)
  // Null = the API doesn't have the setting yet: first in the list wins.
  const [settings, setSettings] = useState<DiscountSettings | null>(null)
  const [untyped, setUntyped] = useState(0)
  const [editing, setEditing] = useState<MemberDiscount | 'new' | null>(null)
  const [deleting, setDeleting] = useState<MemberDiscount | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const api = useCallback((path: string, init?: RequestInit) =>
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/organisations/${ctx?.orgId}${path}`, {
      ...init, headers: { ...(init?.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${ctx?.token}` },
    }), [ctx])

  useEffect(() => {
    const load = async () => {
      const c = await getOrgContext()
      if (c.status === 'signed-out') { router.push('/login'); return }
      if (c.status === 'no-org') { router.push('/onboarding'); return }
      setCtx({ orgId: c.org.id, token: c.token, currency: c.org.currency ?? 'AUD', roles: c.roles })
      if (!canViewDiscounts(c.roles)) { setLoading(false); return }
      const get = (path: string) => fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/organisations/${c.org.id}${path}`, { headers: { Authorization: `Bearer ${c.token}` } })
        .then(r => (r.ok ? r.json() : null)).catch(() => null)
      const [list, tpl, members, org, combine] = await Promise.all([
        get('/discounts'), get('/pass-templates'), get('/members'), canManageDiscounts(c.roles) ? get('') : null, get('/discounts/settings'),
      ])
      if (list) setDiscounts(list); else setError("Couldn't load your discounts. Please refresh the page.")
      setPasses((tpl ?? []).map((p: Pass) => ({ id: p.id, name: p.name })))
      setUntyped((members ?? []).filter((m: { member_type_review?: string | null }) => m.member_type_review).length)
      if (org?.discount_rounding_step != null) setRounding({ step: org.discount_rounding_step, mode: org.discount_rounding_mode })
      if (combine) setSettings(combine)
      setLoading(false)
    }
    load()
  }, [router])

  const reload = async () => {
    const res = await api('/discounts')
    if (res.ok) setDiscounts(await res.json())
  }

  // Runs a change, then re-reads the list (the order can change which ones are ever used).
  const change = async (path: string, init: RequestInit) => {
    setBusy(true)
    setError('')
    try {
      const res = await api(path, init)
      if (!res.ok) { setError((await res.json().catch(() => null))?.error ?? "Couldn't save the change. Please try again."); return false }
      await reload()
      return true
    } catch {
      setError("Couldn't reach the server. Please try again.")
      return false
    } finally { setBusy(false) }
  }

  const move = (i: number, by: -1 | 1) => {
    const ids = discounts.map(d => d.id)
    ;[ids[i], ids[i + by]] = [ids[i + by], ids[i]]
    void change('/discounts/order', { method: 'PUT', body: JSON.stringify({ ids }) })
  }

  const roles = ctx?.roles ?? []
  const canEdit = canManageDiscounts(roles)
  const currency = ctx?.currency ?? 'AUD'
  // Only then does the order decide anything.
  const ordered = !settings || settings.combine === 'first'
  const passNames = (d: MemberDiscount) => {
    if (!d.pass_template_ids) return 'All passes'
    const names = passes.filter(p => d.pass_template_ids!.includes(p.id)).map(p => p.name)
    return names.length ? names.join(', ') : 'No passes on sale'
  }

  return (
    <div className={styles.shell}>
      <Sidebar active="discounts" roles={ctx ? roles : undefined} />
      <div className={styles.main}>
        {loading ? <div style={{ color: color.muted }}>Loading…</div> : !canViewDiscounts(roles) ? <Forbidden /> : (
          <div style={{ maxWidth: space.pageMaxWidth, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: space.cardGap }}>
            <PageHeader eyebrow="Revenue" title="Discounts" actions={canEdit && discounts.length > 0
              ? <Button variant="primary" onClick={() => setEditing('new')} icon={<Plus size={18} strokeWidth={2} aria-hidden />}>New discount</Button> : undefined} />

            {error && <div role="alert" style={alertStyle('danger')}>{error}</div>}

            {discounts.length === 0 ? (
              <Card>
                <EmptyState icon={<BadgePercent size={22} strokeWidth={1.8} />}
                  message="Give seniors, students, children, concession card holders or loyal members a lower price on passes. They see it online, and staff see it when they add a pass."
                  action={canEdit ? <Button variant="primary" onClick={() => setEditing('new')}>Create a discount</Button> : undefined} />
              </Card>
            ) : (
              <>
                {settings ? (
                  <CombineCard settings={settings} canEdit={canEdit} api={api} onSaved={async s => { setSettings(s); await reload() }} />
                ) : (
                  <p style={{ margin: 0, fontSize: 15, color: color.ink2 }}>
                    Checked from the top. A member gets the first discount that fits, and discounts never add together.
                  </p>
                )}
                <Card style={{ overflow: 'hidden' }} aria-label={ordered ? 'Discounts in order' : 'Discounts'}>
                  <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {discounts.map((d, i) => (
                      <li key={d.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 16px', padding: '14px 20px', borderTop: i ? `1px solid ${color.divider}` : 'none' }}>
                        {ordered && <span aria-hidden style={{ width: 20, fontSize: 15, fontWeight: 600, color: color.muted }}>{i + 1}</span>}
                        <div style={{ flex: '1 1 260px', minWidth: 0, opacity: d.is_active ? 1 : 0.6 }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{d.name}</h2>
                            <Chip tone="primary">{discountResult(d, currency)}</Chip>
                          </div>
                          <div style={{ fontSize: 14, color: color.muted, marginTop: 3 }}>{discountWho(d)} · {passNames(d)}{d.show_on_pricing_page === false && ' · Not shown on pricing page'}</div>
                          {d.never_used_because_of && (
                            <div style={{ fontSize: 14, color: color.warnInk, marginTop: 3 }}>
                              Never used: &ldquo;{d.never_used_because_of}&rdquo; is higher up and covers the same members and passes.
                            </div>
                          )}
                        </div>
                        {canEdit && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                            <Toggle checked={d.is_active} disabled={busy} ariaLabel={`${d.name} is on`}
                              onChange={on => change(`/discounts/${d.id}`, { method: 'PUT', body: JSON.stringify({ ...d, is_active: on }) })} />
                            {ordered && discounts.length > 1 && ([[-1, 'up', ArrowUp], [1, 'down', ArrowDown]] as const).map(([by, dir, Icon]) => (
                              <button key={dir} type="button" aria-label={`Move ${d.name} ${dir}`} onClick={() => move(i, by)}
                                disabled={busy || i + by < 0 || i + by >= discounts.length} className={`${ui.button} ${ui.focusable}`}
                                style={{ ...buttonStyle('secondary', 'sm'), width: 36, padding: 0, opacity: i + by < 0 || i + by >= discounts.length ? 0.4 : 1 }}>
                                <Icon size={16} aria-hidden />
                              </button>
                            ))}
                            <Button size="sm" onClick={() => setEditing(d)}>Edit<span className={styles.srOnly}> {d.name}</span></Button>
                            <Button size="sm" onClick={() => setDeleting(d)}>Delete<span className={styles.srOnly}> {d.name}</span></Button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </Card>
                <div style={{ fontSize: 14, color: color.muted, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {rounding && (
                    <span>
                      {rounding.step <= 0.01 ? 'Discounted prices are not rounded.' : `Discounted prices are rounded ${rounding.mode === 'nearest' ? 'to the nearest' : `${rounding.mode} to a multiple of`} ${formatMoney(rounding.step, currency)}.`}{' '}
                      <Link href="/dashboard/settings#rounding" style={{ color: color.primary }}>Change rounding</Link>
                    </span>
                  )}
                  {untyped > 0 && (
                    <span>
                      {untyped === 1 ? '1 member needs' : `${untyped} members need`} their member type set or checked before discounts are right for them.{' '}
                      <Link href="/dashboard/members?type=review" style={{ color: color.primary }}>Review members</Link>
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {editing && (
        <DiscountModal discount={editing === 'new' ? null : editing} passes={passes} currency={currency} api={api}
          onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); setError(''); await reload() }} />
      )}
      {deleting && (
        <Modal title={`Delete ${deleting.name}?`} onClose={() => setDeleting(null)}>
          <p style={{ margin: '0 0 18px', fontSize: 15, color: color.ink2 }}>
            New sales won&apos;t use it. Passes already sold keep the price they were sold at.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Button onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="primary" disabled={busy} onClick={async () => { await change(`/discounts/${deleting.id}`, { method: 'DELETE' }); setDeleting(null) }}>Delete discount</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
