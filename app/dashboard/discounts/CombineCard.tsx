'use client'

import { useState } from 'react'
import { Button, Card, Field, alertStyle, controlStyle } from '@/app/components/admin'
import type { DiscountCombine, DiscountSettings } from '@/lib/discounts'
import { color, space } from '@/lib/ui/tokens'

// What a member gets when more than one discount fits (spec 05 §5.5). The API works out the price.
const CHOICES: { value: DiscountCombine; label: string; hint: string }[] = [
  { value: 'first', label: 'The first one in the list', hint: 'Use the arrows to change the order.' },
  { value: 'all', label: 'All of them, added together', hint: 'For example, 10% off and 3% off is 13% off.' },
  { value: 'highest', label: 'Only the highest one', hint: 'The member pays the lowest price.' },
  { value: 'lowest', label: 'Only the lowest one', hint: 'The member gets the smallest discount that fits.' },
]

export default function CombineCard({ settings, canEdit, api, onSaved }: {
  settings: DiscountSettings
  canEdit: boolean
  api: (path: string, init?: RequestInit) => Promise<Response>
  onSaved: (s: DiscountSettings) => void
}) {
  const [combine, setCombine] = useState<DiscountCombine>(settings.combine)
  const [max, setMax] = useState(settings.max_percent != null ? String(settings.max_percent) : '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const choice = CHOICES.find(c => c.value === combine)!
  const savedMax = settings.max_percent != null ? String(settings.max_percent) : ''
  const dirty = combine !== settings.combine || (combine === 'all' && max.trim() !== savedMax)

  const save = async () => {
    setBusy(true)
    setMsg(null)
    try {
      const res = await api('/discounts/settings', {
        method: 'PUT', body: JSON.stringify({ combine, max_percent: combine === 'all' && max.trim() ? Number(max) : null }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok) { onSaved(data); setMsg({ ok: true, text: 'Saved. New sales use this from now on.' }) }
      else setMsg({ ok: false, text: data?.error ?? "Couldn't save the change. Please try again." })
    } catch {
      setMsg({ ok: false, text: "Couldn't reach the server. Please try again." })
    }
    setBusy(false)
  }

  return (
    <Card style={{ padding: 20 }}>
      <form onSubmit={e => { e.preventDefault(); void save() }} style={{ display: 'flex', flexDirection: 'column', gap: space.formGap }}>
        <Field label="When more than one discount fits, the member gets" htmlFor="dc-combine" hint={choice.hint}>
          <select id="dc-combine" value={combine} disabled={!canEdit} aria-describedby="dc-combine-hint"
            onChange={e => { setCombine(e.target.value as DiscountCombine); setMsg(null) }} style={{ ...controlStyle, maxWidth: 360 }}>
            {CHOICES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        {combine === 'all' && (
          <Field label="Most they can take off together (%)" htmlFor="dc-max" hint="Leave blank for no limit.">
            <input id="dc-max" type="number" inputMode="decimal" min="1" max="99" step="0.01" value={max} disabled={!canEdit} aria-describedby="dc-max-hint"
              onChange={e => { setMax(e.target.value); setMsg(null) }} style={{ ...controlStyle, maxWidth: 200 }} />
          </Field>
        )}
        {msg && (msg.ok
          ? <div role="status" style={{ fontSize: 14, color: color.muted }}>{msg.text}</div>
          : <div role="alert" style={alertStyle('danger')}>{msg.text}</div>)}
        {canEdit && dirty && <div><Button variant="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></div>}
      </form>
    </Card>
  )
}
