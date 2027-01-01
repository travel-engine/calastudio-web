'use client'

import { useState } from 'react'
import { Button, CheckRow, Field, Modal, Segmented, alertStyle, controlStyle } from '@/app/components/admin'
import { DISCOUNT_WHO, LOYALTY, type MemberDiscount } from '@/lib/discounts'
import { color, space } from '@/lib/ui/tokens'

const DEFAULT_NAMES: Record<string, string> = { concession: 'Concession card discount', senior: 'Senior discount', child: 'Child discount', student: 'Student discount', adult: 'Adult discount', [LOYALTY]: 'Loyalty discount' }

const RESULTS = [
  { value: 'percent_discount', label: 'Percent off' },
  { value: 'fixed_discount', label: 'Amount off' },
  { value: 'fixed_price', label: 'Set price' },
] as const

export default function DiscountModal({ discount, passes, currency, api, onClose, onSaved }: {
  discount: MemberDiscount | null
  passes: { id: string; name: string }[]
  currency: string
  api: (path: string, init?: RequestInit) => Promise<Response>
  onClose: () => void
  onSaved: () => void
}) {
  const [who, setWho] = useState(discount?.member_type ?? 'senior')
  const [name, setName] = useState(discount?.name ?? DEFAULT_NAMES.senior)
  const [result, setResult] = useState<MemberDiscount['result_type']>(discount?.result_type ?? 'percent_discount')
  const [amount, setAmount] = useState(discount ? String(discount.amount) : '')
  const [every, setEvery] = useState(discount?.every_sessions ? String(discount.every_sessions) : '100')
  const [most, setMost] = useState(discount?.max_amount != null ? String(discount.max_amount) : '')
  const loyalty = who === LOYALTY
  // Passes no longer on sale are dropped when an old discount is edited.
  const [chosen, setChosen] = useState<string[] | null>(discount?.pass_template_ids?.filter(id => passes.some(p => p.id === id)) ?? null)
  const [advertise, setAdvertise] = useState(discount?.show_on_pricing_page ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    if (!amount.trim() || Number.isNaN(Number(amount))) { setError(result === 'fixed_price' ? 'Enter the price.' : 'Enter how much comes off.'); return }
    if (loyalty && !every.trim()) { setError('Enter how many classes earn each step.'); return }
    if (loyalty && !most.trim()) { setError('Enter the most the discount can reach.'); return }
    setBusy(true)
    setError('')
    try {
      const res = await api(discount ? `/discounts/${discount.id}` : '/discounts', {
        method: discount ? 'PUT' : 'POST',
        body: JSON.stringify({ name, member_type: who, result_type: result, amount: Number(amount), pass_template_ids: chosen, is_active: discount?.is_active ?? true, show_on_pricing_page: advertise,
          every_sessions: loyalty ? Number(every) : null, max_amount: loyalty ? Number(most) : null }),
      })
      if (res.ok) { onSaved(); return }
      setError((await res.json().catch(() => null))?.error ?? "Couldn't save the discount. Please try again.")
    } catch {
      setError("Couldn't reach the server. Please try again.")
    }
    setBusy(false)
  }

  return (
    <Modal title={discount ? 'Edit discount' : 'New discount'} onClose={onClose} width={520}>
      <form onSubmit={e => { e.preventDefault(); void save() }} style={{ display: 'flex', flexDirection: 'column', gap: space.formGap }}>
        {error && <div role="alert" style={alertStyle('danger')}>{error}</div>}
        <Field label="Who gets it" htmlFor="ds-who">
          <select id="ds-who" value={who} style={controlStyle} onChange={e => {
            if (name === DEFAULT_NAMES[who]) setName(DEFAULT_NAMES[e.target.value])
            setWho(e.target.value)
            if (e.target.value === LOYALTY && result === 'fixed_price') setResult('percent_discount')
          }}>
            {DISCOUNT_WHO.map(w => <option key={w.value} value={w.value}>{w.label}</option>)}
          </select>
        </Field>
        <Field label="Name" htmlFor="ds-name" hint="Members see this next to the price.">
          <input id="ds-name" type="text" maxLength={60} value={name} onChange={e => setName(e.target.value)} aria-describedby="ds-name-hint" style={controlStyle} />
        </Field>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Segmented options={RESULTS.filter(r => !loyalty || r.value !== 'fixed_price').map(r => ({ ...r }))} value={result} onChange={v => setResult(v as MemberDiscount['result_type'])} label="How the price changes" />
          <Field label={result === 'percent_discount' ? 'Percent off (%)' : result === 'fixed_discount' ? `Amount off (${currency})` : `Price they pay (${currency})`} htmlFor="ds-amount">
            <input id="ds-amount" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} style={{ ...controlStyle, maxWidth: 200 }} />
          </Field>
          {loyalty && (
            <>
              <Field label="For every (classes attended)" htmlFor="ds-every" hint="Includes classes from before CalaStudio.">
                <input id="ds-every" type="number" inputMode="numeric" min="1" step="1" value={every} onChange={e => setEvery(e.target.value)} aria-describedby="ds-every-hint" style={{ ...controlStyle, maxWidth: 200 }} />
              </Field>
              <Field label={result === 'percent_discount' ? 'Up to (%)' : `Up to (${currency})`} htmlFor="ds-most" hint="The discount stops growing here.">
                <input id="ds-most" type="number" inputMode="decimal" min="0" step="0.01" value={most} onChange={e => setMost(e.target.value)} aria-describedby="ds-most-hint" style={{ ...controlStyle, maxWidth: 200 }} />
              </Field>
            </>
          )}
        </div>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend style={{ fontSize: 14, fontWeight: 600, padding: 0, marginBottom: 4 }}>Passes</legend>
          <CheckRow checked={chosen === null} onChange={all => setChosen(all ? null : [])}>All passes, including ones you add later</CheckRow>
          {chosen !== null && (
            <div style={{ maxHeight: 220, overflowY: 'auto', borderTop: `1px solid ${color.divider}`, paddingTop: 4 }}>
              {passes.map(p => (
                <CheckRow key={p.id} checked={chosen.includes(p.id)} onChange={on => setChosen(on ? [...chosen, p.id] : chosen.filter(x => x !== p.id))}>{p.name}</CheckRow>
              ))}
            </div>
          )}
        </fieldset>
        <div>
          <CheckRow checked={advertise} onChange={setAdvertise}>Show on pricing page</CheckRow>
          <p style={{ margin: 0, fontSize: 14, color: color.muted }}>Tells visitors the discount exists. Members who qualify get it either way.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save discount'}</Button>
        </div>
      </form>
    </Modal>
  )
}
