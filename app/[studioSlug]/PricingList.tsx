'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { formatDate } from '@/lib/dates'
import PassPurchaseModal from './PassPurchaseModal'
import MembershipPurchaseModal from './MembershipPurchaseModal'
import { capLabel, coverageLabel, membershipTerms, priceLabel, type MembershipTemplate } from '@/lib/memberships'
import styles from './photofirst.module.css'
import PriceTag, { type DiscountedPrice } from '@/app/components/PriceTag'
import { studioPath } from '@/lib/seo'
import { discountResult, type MemberDiscount } from '@/lib/discounts'

export interface PassTemplate {
  id: string
  name: string
  description: string | null
  price: number
  currency: string
  pass_type: 'credit' | 'unlimited'
  credit_count: number | null
  expiry_type: 'fixed_date' | 'rolling_days' | 'rolling_months'
  expiry_rolling_value: number | null
  expiry_fixed_date: string | null
  session_type_restriction: string[] | null
  delivery_mode_restriction: string[] | null
  // Purchase limits (API #92): shown as labels; the API enforces them.
  limit_per_member?: number | null
  new_members_only?: boolean
}

// What the signed-in member pays (with any discount) and whether they may buy it.
type MemberOffer = DiscountedPrice & { eligible: boolean | null; ineligible_reason: 'limit_reached' | 'not_new_member' | null }

// Discounts to mention to someone whose prices can't include one yet; the API sends none to a member
// who already sees their own prices.
interface DiscountHint {
  prompt: 'sign_in' | 'set_type' | null
  discounts: (Pick<MemberDiscount, 'name' | 'result_type' | 'amount' | 'every_sessions' | 'max_amount'> & { all_passes: boolean })[]
}

const INELIGIBLE: Record<string, string> = {
  limit_reached: 'You’ve already used this offer',
  not_new_member: 'For new members only',
}

function limitLabels(t: PassTemplate): string[] {
  return [
    t.new_members_only ? 'New members only' : null,
    t.limit_per_member ? `Limit ${t.limit_per_member} per member` : null,
  ].filter((x): x is string => !!x)
}

// Pinned locale: this component is SSR'd then hydrated, so an undefined (runtime-default) locale
// formats differently on the Node server vs. the browser and trips a hydration mismatch.
const money = (n: number, c: string) => {
  try { return new Intl.NumberFormat('en-AU', { style: 'currency', currency: c }).format(n) }
  catch { return `${c} ${n.toFixed(2)}` }
}

function expiryText(t: PassTemplate): string | null {
  if (t.expiry_type === 'fixed_date') {
    return t.expiry_fixed_date ? `Valid until ${formatDate(t.expiry_fixed_date)}` : null
  }
  if (t.expiry_type === 'rolling_days' && t.expiry_rolling_value) {
    return `Valid ${t.expiry_rolling_value} days from purchase`
  }
  if (t.expiry_type === 'rolling_months' && t.expiry_rolling_value) {
    return `Valid ${t.expiry_rolling_value} month${t.expiry_rolling_value === 1 ? '' : 's'} from purchase`
  }
  return null
}

function restrictionText(t: PassTemplate): string | null {
  const parts = [
    ...(t.session_type_restriction ?? []),
    ...(t.delivery_mode_restriction ?? []).map(m => (m === 'online' ? 'Online' : 'In person')),
  ]
  return parts.length > 0 ? `Valid for: ${parts.join(', ')}` : null
}

// Cards stay collapsed to name + price; what's included and the terms open underneath.
function CardDetails({ children }: { children: React.ReactNode }) {
  return (
    <details style={{ marginTop: '6px' }}>
      <summary className={styles.passListMuted} style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--ink)', minHeight: '32px', display: 'list-item' }}>
        Details
      </summary>
      {children}
    </details>
  )
}

export default function PricingList({
  studioSlug, templates, memberships = [], orgId, currency, brandColor, stripeAccountId, paymentsEnabled,
}: {
  studioSlug: string
  templates: PassTemplate[]
  memberships?: MembershipTemplate[]
  orgId: string
  currency: string
  brandColor: string
  stripeAccountId: string | null
  paymentsEnabled: boolean
}) {
  // undefined = still resolving the Supabase session; null = signed out.
  const [token, setToken] = useState<string | null | undefined>(undefined)
  const [buying, setBuying] = useState<PassTemplate | null>(null)
  const [justBought, setJustBought] = useState<string | null>(null)
  const [joining, setJoining] = useState<MembershipTemplate | null>(null)
  // For a signed-in member: their own prices, and which limited offers they can't buy (the page
  // itself is cached for everyone at the normal prices).
  const [mine, setMine] = useState<Record<string, MemberOffer>>({})

  const [hint, setHint] = useState<DiscountHint | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => setToken(session?.access_token ?? null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setToken(session?.access_token ?? null))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!token) { setMine({}); return }
    let cancelled = false
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/public/${studioSlug}/pass-templates`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : []))
      .then((rows: (PassTemplate & MemberOffer)[]) => {
        if (cancelled) return
        setMine(Object.fromEntries(rows.map(r => [r.id, r])))
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [token, studioSlug, justBought])

  useEffect(() => {
    if (token === undefined || templates.length === 0) return
    let cancelled = false
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/public/${studioSlug}/discounts`, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)
      .then(r => (r.ok ? r.json() : null))
      .then((h: DiscountHint | null) => { if (!cancelled) setHint(h) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [token, studioSlug, templates.length])

  if (templates.length === 0 && memberships.length === 0) {
    return <div className={styles.emptyState}>This studio doesn&apos;t have any passes for sale right now.</div>
  }

  const canPay = paymentsEnabled && !!stripeAccountId

  // The buy button's states are the same for a pass and a membership.
  const action = (id: string, label: string, onBuy: () => void, doneText: string) =>
    justBought === id ? (
      <div style={{ fontSize: '15px', color: 'var(--ink)', fontWeight: 600 }}>
        ✓ {doneText} — <Link href={studioPath(studioSlug, '/account?tab=passes')} style={{ textDecoration: 'underline' }}>view in your account</Link>
      </div>
    ) : token === undefined ? (
      <button disabled className={styles.smallBtn}>…</button>
    ) : token === null ? (
      <Link href={studioPath(studioSlug, '/account')} className={styles.smallBtn}>Sign in to buy</Link>
    ) : !canPay ? (
      <div style={{ fontSize: '14px', color: 'var(--danger)' }}>This studio hasn&apos;t set up card payments yet.</div>
    ) : (
      <button onClick={onBuy} className={styles.smallBtn}>{label}</button>
    )

  const both = memberships.length > 0 && templates.length > 0

  return (
    <>
      {memberships.length > 0 && (
        <section style={{ marginBottom: both ? '40px' : 0 }}>
          {both && <h2 className={styles.passesH2}>Memberships</h2>}
          <div className={styles.passGridFull}>
            {memberships.map(m => {
              const cap = capLabel(m.session_cap, m.period_type, m.period_rolling_value)
              return (
                <div key={m.id} className={styles.passListCard}>
                  <div className={styles.passListName}>{m.name}</div>
                  <div className={styles.passListPrice}>{priceLabel(m, money)}</div>
                  <CardDetails>
                    <div className={styles.passListDetail}>{m.session_cap == null ? 'Unlimited sessions' : cap.replace(/^(\d+)/, '$1 sessions')}</div>
                    <div className={styles.passListMuted}>{coverageLabel(m.session_type_restriction)}</div>
                    <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
                      {membershipTerms(m, money).map(line => <li key={line} className={styles.passListMuted}>{line}</li>)}
                    </ul>
                    {m.description && <p className={styles.passListDetail} style={{ marginTop: '10px', color: 'var(--text-body)' }}>{m.description}</p>}
                  </CardDetails>
                  <div style={{ marginTop: 'auto', paddingTop: '16px' }}>
                    {action(m.id, 'Join', () => setJoining(m), 'Joined')}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {both && <h2 className={styles.passesH2}>Class passes</h2>}
      {hint?.prompt && hint.discounts.length > 0 && (
        <p style={{ margin: '0 0 18px', fontSize: 15, lineHeight: 1.55, color: 'var(--text-body)' }}>
          <strong style={{ color: 'var(--ink)' }}>
            {hint.discounts.map(d => `${d.name}: ${discountResult(d, currency, money)}${d.all_passes ? '' : d.result_type === 'fixed_price' || d.every_sessions ? ' for selected passes' : ' selected passes'}`).join(' · ')}.
          </strong>{' '}
          {hint.prompt === 'sign_in'
            ? <><Link href={studioPath(studioSlug, '/account')} style={{ textDecoration: 'underline' }}>Sign in</Link> to see your price.</>
            : <>To see if you qualify, add your date of birth in <Link href={studioPath(studioSlug, '/account')} style={{ textDecoration: 'underline' }}>your account</Link> or ask the studio.</>}
        </p>
      )}
      {templates.length > 0 && <div className={styles.passGridFull}>
        {templates.map(t => {
          const expiry = expiryText(t)
          const restriction = restrictionText(t)
          const unlimited = t.pass_type === 'unlimited' || t.credit_count == null
          return (
            <div key={t.id} className={styles.passListCard}>
              <div className={styles.passListName}>{t.name}</div>
              <div className={styles.passListPrice}><PriceTag value={mine[t.id] ?? t} currency={t.currency || currency} format={money} /></div>
              {limitLabels(t).length > 0 && (
                <div className={styles.passListMuted} style={{ marginTop: '4px', fontWeight: 600 }}>{limitLabels(t).join(' · ')}</div>
              )}
              <CardDetails>
                <div className={styles.passListDetail}>
                  {unlimited ? 'Unlimited classes' : `${t.credit_count} class${t.credit_count === 1 ? '' : 'es'}`}
                </div>
                {expiry && <div className={styles.passListMuted}>{expiry}</div>}
                {restriction && <div className={styles.passListMuted}>{restriction}</div>}
                {t.description && <p className={styles.passListDetail} style={{ marginTop: '10px', color: 'var(--text-body)' }}>{t.description}</p>}
              </CardDetails>

              <div style={{ marginTop: 'auto', paddingTop: '16px' }}>
                {justBought !== t.id && mine[t.id]?.eligible === false ? (
                  <div style={{ fontSize: '15px', color: 'var(--text-meta)', fontWeight: 600 }}>
                    {INELIGIBLE[mine[t.id].ineligible_reason ?? ''] ?? 'Not available to you'}
                  </div>
                ) : action(t.id, 'Buy this pass', () => setBuying({ ...t, ...mine[t.id] }), 'Added')}
              </div>
            </div>
          )
        })}
      </div>}

      {buying && token && stripeAccountId && (
        <PassPurchaseModal
          template={buying}
          orgId={orgId}
          token={token}
          studioSlug={studioSlug}
          stripeAccountId={stripeAccountId}
          currency={currency}
          brandColor={brandColor}
          onClose={() => setBuying(null)}
          onPurchased={() => { setJustBought(buying.id); setBuying(null) }}
        />
      )}

      {joining && token && stripeAccountId && (
        <MembershipPurchaseModal
          template={joining}
          orgId={orgId}
          token={token}
          studioSlug={studioSlug}
          stripeAccountId={stripeAccountId}
          onClose={() => setJoining(null)}
          onPurchased={() => { setJustBought(joining.id); setJoining(null) }}
        />
      )}
    </>
  )
}
