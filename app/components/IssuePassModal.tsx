'use client'

import React, { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { can } from '@/lib/permissions'
import PriceTag, { type DiscountedPrice } from '@/app/components/PriceTag'
import { formatMoney } from '@/lib/money'
import { memberTypeLabel, type MemberTypeReview } from '@/lib/memberTypes'
import { color, font, radius, space } from '@/lib/ui/tokens'
import { Button, CheckRow, Field, buttonStyle, controlStyle } from '@/app/components/admin'
import ui from '@/app/components/admin/admin.module.css'

// "Add a pass for {member}": staff issue a pass, paid now, comp, or unpaid (the member pays later
// from a payment reminder), optionally at a one-off price with a reason. Shared by the member page
// and the class roster (adding a guest when the member has no credit left). POST /member-passes.

interface PassTemplate {
  id: string
  name: string
  pass_type: 'credit' | 'unlimited'
  credit_count: number | null
  price: number
  currency: string
  is_active: boolean
}

// GET /members/{id}/pass-prices: what each pass costs this member, and why.
interface MemberPrices {
  member_type: string | null
  member_type_review: MemberTypeReview
  passes: (DiscountedPrice & { pass_template_id: string; checks: { name: string; used: boolean; note: string }[] })[]
}

// 'unpaid' = added now, member pays later (Mark as paid / payment reminder); '' = comp, no payment.
const paymentMethodOptions: { value: string; label: string }[] = [
  { value: 'unpaid', label: 'Not paid yet (member pays later)' },
  { value: '', label: 'No payment (comp / promo)' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'credit_card', label: 'Credit card' },
  { value: 'debit_card', label: 'Debit card' },
  { value: 'gift', label: 'Gift card' },
]

const EMPTY = { passTemplateId: '', effectiveFrom: '', notes: '', paymentMethod: 'unpaid', price: '', priceReason: '', sendReminder: false }
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 6, color: color.ink }

export default function IssuePassModal({ api, memberId, memberName, permissions, intro, onClose, onIssued }: {
  api: (path: string, init?: RequestInit) => Promise<Response>
  memberId: string
  memberName: string
  permissions: string[]
  // Optional line under the title, e.g. why a pass is needed ("…no credits left for a guest").
  intro?: string
  onClose: () => void
  // Called after the pass is added; the message is for a toast (null when nothing needs saying).
  onIssued: (message: string | null) => void
}) {
  const [templates, setTemplates] = useState<PassTemplate[]>([])
  const [prices, setPrices] = useState<MemberPrices | null | 'failed'>(null)
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api('/pass-templates').then(async res => {
      if (active && res.ok) setTemplates((await res.json() as PassTemplate[]).filter(t => t.is_active))
    }).catch(() => {})
    api(`/members/${memberId}/pass-prices`).then(async res => { if (active) setPrices(res.ok ? await res.json() : 'failed') })
      .catch(() => { if (active) setPrices('failed') })
    return () => { active = false }
  }, [api, memberId])

  // This member's price for the chosen pass (with any discount), not the pass's normal price.
  const known = prices && prices !== 'failed' ? prices : null
  const mine = known?.passes.find(p => p.pass_template_id === form.passTemplateId)

  const submit = async () => {
    if (!form.passTemplateId) { setError('Choose a pass'); return }
    const tpl = templates.find(t => t.id === form.passTemplateId)
    const method = form.paymentMethod
    const isComp = method === ''
    const priceNum = form.price.trim() === '' ? null : Number(form.price)
    const usual = mine?.price ?? tpl?.price
    const overridden = !isComp && priceNum !== null && usual !== undefined && priceNum !== usual
    if (overridden && (Number.isNaN(priceNum) || (priceNum as number) < 0)) { setError('Enter a valid price.'); return }
    if (overridden && !form.priceReason.trim()) { setError('Add a reason for the different price.'); return }
    setBusy(true)
    setError('')
    try {
      const res = await api('/member-passes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: memberId,
          pass_template_id: form.passTemplateId,
          effective_from: form.effectiveFrom || null,
          auto_renew_enabled: false,
          notes: form.notes || null,
          payment_method: method && method !== 'unpaid' ? method : null,
          unpaid: method === 'unpaid',
          ...(overridden ? { price: priceNum, price_reason: form.priceReason.trim() } : {}),
          ...(method === 'unpaid' && form.sendReminder ? { send_payment_reminder: true } : {}),
        }),
      })
      if (res.ok) {
        onIssued(method === 'unpaid'
          ? form.sendReminder
            ? 'Pass added as unpaid. A payment link has been emailed.'
            : 'Pass added as unpaid. Mark it paid or send a payment reminder from the pass.'
          : null)
        return
      }
      const data = await res.json().catch(() => null)
      setError(
        data?.code === 'price_reason_required' ? 'Add a reason for the different price.'
          : data?.code === 'invalid_price' ? 'Enter a valid price (no more than 2 decimal places) and a reason under 500 characters.'
            : data?.code === 'nothing_to_pay' ? 'The price is $0, so there is nothing to pay. Choose "No payment" instead.'
              : data?.code === 'stripe_unavailable' ? "Your studio isn't connected to Stripe, so a payment link can't be emailed. Untick it and mark the pass paid later."
                : data?.code === 'forbidden' ? "You don't have permission to do this."
                  : data?.error ?? 'Could not issue this pass.')
    } catch {
      setError('Could not reach the server. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const tpl = templates.find(x => x.id === form.passTemplateId)
  const usualPrice = mine?.price ?? tpl?.price ?? 0

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(23, 32, 28, 0.4)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: 24,
    }}>
      <div role="dialog" aria-modal="true" aria-labelledby="issue-heading" style={{
        background: color.surface, borderRadius: radius.card, padding: 28, width: '100%', maxWidth: 480,
        maxHeight: 'calc(100vh - 48px)', overflowY: 'auto',
        boxShadow: '0 20px 60px rgba(0,0,0,0.2)', fontFamily: font.body,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: intro ? 6 : 16 }}>
          <h2 id="issue-heading" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Add a pass for {memberName}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className={ui.focusable}
            style={{ ...buttonStyle('secondary', 'sm'), width: 36, padding: 0 }}>
            <X size={16} strokeWidth={2} aria-hidden />
          </button>
        </div>
        {intro && <p style={{ margin: '0 0 16px', fontSize: 15, color: color.ink2 }}>{intro}</p>}

        {error && (
          <div role="alert" style={{ padding: '10px 12px', background: color.dangerBg, borderRadius: radius.control, color: color.dangerInk, fontSize: 15, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: space.formGap }}>
          <Field label="Pass" htmlFor="issue-pass" hint={templates.length === 0 ? 'No active pass types yet. Create one on the Passes page.' : undefined}>
            <select id="issue-pass" value={form.passTemplateId} onChange={e => setForm(f => ({ ...f, passTemplateId: e.target.value }))} style={controlStyle}>
              <option value="">Choose a pass type…</option>
              {templates.map(t => (
                <option key={t.id} value={t.id}>{t.name} · {t.pass_type === 'credit' ? `${t.credit_count} credits` : 'unlimited'}</option>
              ))}
            </select>
          </Field>

          {tpl && form.paymentMethod !== '' && (
            <div style={{ padding: '14px 16px', border: `1px solid ${color.border}`, borderRadius: radius.control, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 24, fontWeight: 600 }}><PriceTag value={mine ?? { price: tpl.price }} currency={tpl.currency} /></div>
              {prices === 'failed' && <span role="alert" style={{ fontSize: 14, color: color.warnInk }}>Couldn&apos;t check this member&apos;s discounts. This is the normal price.</span>}
              {known?.member_type_review && !!mine?.checks.length && (
                <span style={{ fontSize: 14, color: color.warnInk }}>
                  {known.member_type_review === 'missing' ? 'No member type set, so senior, child, student and concession discounts aren\'t used. Set it under Edit details.' : "Set to Adult, but their date of birth doesn't match. Check it under Edit details."}
                </span>
              )}
              {!!mine?.checks.length && (
                <details style={{ fontSize: 14, color: color.ink2 }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Why this price?</summary>
                  <div style={{ marginTop: 6 }}>Member type: {known?.member_type ? memberTypeLabel(known.member_type) : 'not set'}</div>
                  <ol style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                    {mine.checks.map((c, i) => <li key={i} style={{ fontWeight: c.used ? 600 : 400 }}>{c.name}: {c.note}</li>)}
                  </ol>
                </details>
              )}
            </div>
          )}

          <Field label="Starts" htmlFor="issue-from" hint="Leave blank for today. Expiry comes from the pass type; to carry over a balance from another system, add the pass, then use Manage to set the credits left and dates.">
            <input id="issue-from" type="date" value={form.effectiveFrom} onChange={e => setForm(f => ({ ...f, effectiveFrom: e.target.value }))} style={controlStyle} />
          </Field>

          <div>
            <label htmlFor="issue-payment" style={labelStyle}>Payment</label>
            <select id="issue-payment" value={form.paymentMethod} onChange={e => setForm(f => ({ ...f, paymentMethod: e.target.value }))} style={controlStyle}>
              {paymentMethodOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {(() => {
              const m = form.paymentMethod
              const typed = form.price.trim() !== '' && !Number.isNaN(Number(form.price)) ? Number(form.price) : null
              const shown = tpl ? formatMoney(typed ?? usualPrice, tpl.currency) : 'the pass price'
              const text = m === 'unpaid'
                ? `They can book with it straight away. It shows as unpaid (${shown}) until you mark it paid or they pay by card from a payment reminder.`
                : m === '' ? 'No payment is recorded.'
                  : `Records a ${shown} payment in this member's order history.`
              return <p style={{ margin: '6px 0 0', fontSize: 13, color: color.muted }}>{text}</p>
            })()}
          </div>

          {form.paymentMethod !== '' && can(permissions, 'pass.override_price') && (() => {
            const differs = tpl !== undefined && form.price.trim() !== '' && Number(form.price) !== usualPrice
            return (
              <>
                <Field label={`Price${tpl ? ` (usually ${formatMoney(usualPrice, tpl.currency)})` : ''}`} htmlFor="issue-price"
                  hint="Change it for a one-off deal. This replaces any discount. Leave blank for the usual price.">
                  <input id="issue-price" type="number" inputMode="decimal" min="0" step="0.01" placeholder={tpl ? String(usualPrice) : ''}
                    value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} style={controlStyle} />
                </Field>
                {differs && (
                  <Field label="Reason for the different price" htmlFor="issue-price-reason">
                    <input id="issue-price-reason" type="text" placeholder="e.g. Injured, agreed with Sam" value={form.priceReason}
                      onChange={e => setForm(f => ({ ...f, priceReason: e.target.value }))} style={controlStyle} />
                  </Field>
                )}
              </>
            )
          })()}

          {form.paymentMethod === 'unpaid' && (
            <CheckRow checked={form.sendReminder} onChange={v => setForm(f => ({ ...f, sendReminder: v }))}>
              Email them a payment link now (they can pay by card)
            </CheckRow>
          )}

          <Field label="Notes (optional)" htmlFor="issue-notes">
            <input id="issue-notes" type="text" placeholder="e.g. comp for referral, family member" value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} style={controlStyle} />
          </Field>

          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <Button onClick={onClose} style={{ flex: 1 }}>Cancel</Button>
            <Button variant="primary" onClick={submit} disabled={busy || !form.passTemplateId} style={{ flex: 1 }}>
              {busy ? 'Adding…' : 'Add pass'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
