'use client'

import { useRef, useState } from 'react'
import styles from '../photofirst.module.css'
import StripePaymentForm from '../StripePaymentForm'
import PriceTag, { type DiscountedPrice } from '@/app/components/PriceTag'
import { formatMoney } from '@/lib/money'
import { isAlreadyPaid, waitForPayment } from '@/lib/confirmPayment'

// "Unpaid · A$40.00 · Pay now" on a pass the studio added as pay-later (My passes). The member can
// already book with it; this lets them pay by card here instead of from the reminder email.
// POST /members/me/member-passes/{id}/payment-intent → PaymentElement; then the API confirms it with
// Stripe and we reload the passes until it shows paid.

export default function UnpaidPassPay({ api, studioSlug, passId, value, currency, onPaid }: {
  api: (path: string, init?: RequestInit) => Promise<Response>
  studioSlug: string
  passId: string
  value: DiscountedPrice
  currency: string
  onPaid: () => Promise<boolean>
}) {
  const [phase, setPhase] = useState<'idle' | 'starting' | 'pay' | 'confirming' | 'pending'>('idle')
  const [clientSecret, setClientSecret] = useState('')
  const paymentId = useRef<string | undefined>(undefined)
  const [account, setAccount] = useState('')
  const [error, setError] = useState('')
  const price = formatMoney(value.price, currency)

  const start = async () => {
    setPhase('starting')
    setError('')
    try {
      const [orgRes, res] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/public/${studioSlug}`),
        api(`/members/me/member-passes/${passId}/payment-intent`, { method: 'POST' }),
      ])
      const org = orgRes.ok ? await orgRes.json() : null
      const data = await res.json().catch(() => null)
      if (isAlreadyPaid(res, data)) { setPhase(await onPaid() ? 'idle' : 'pending'); return }
      if (!res.ok || !data?.client_secret || !org?.stripe_account_id) {
        setError(data?.code === 'stripe_unavailable' || (res.ok && !org?.stripe_account_id)
          ? "Card payments aren't available right now. Please pay the studio directly."
          : data?.error || "Couldn't start the payment. Please try again.")
        setPhase('idle')
        return
      }
      setAccount(org.stripe_account_id)
      paymentId.current = data.payment_id
      setClientSecret(data.client_secret)
      setPhase('pay')
    } catch {
      setError("Couldn't reach the server. Please try again.")
      setPhase('idle')
    }
  }

  const confirm = async () => {
    setPhase('confirming')
    const paid = await waitForPayment({
      paymentId: paymentId.current, what: 'paid pass', look: onPaid,
      confirm: () => api(`/members/me/payments/${paymentId.current}/confirm`, { method: 'POST' }),
    })
    if (!paid) setPhase('pending')
  }

  return (
    <div style={{ borderTop: '1px solid var(--line)', padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 15, color: 'var(--ink)' }}>
          <strong>Unpaid</strong> · <PriceTag compact value={value} currency={currency} />
          <span style={{ display: 'block', fontSize: 13, color: 'var(--text-meta)' }}>You can already book with this pass.</span>
        </span>
        {(phase === 'idle' || phase === 'starting') && (
          <button type="button" className={styles.smallBtn} onClick={start} disabled={phase === 'starting'}>
            {phase === 'starting' ? 'Setting up…' : `Pay ${price}`}
          </button>
        )}
      </div>
      {error && <div className={styles.noticeError} style={{ marginBottom: 0 }}>{error}</div>}
      {phase === 'pay' && clientSecret && account && (
        <StripePaymentForm clientSecret={clientSecret} stripeAccountId={account} submitLabel={`Pay ${price}`}
          onSuccess={confirm} onError={m => { setError(m); setPhase('idle') }} />
      )}
      {phase === 'confirming' && <div className={styles.drawerStatus} style={{ padding: '8px 0' }}>Confirming your payment…</div>}
      {phase === 'pending' && (
        <div className={styles.noticeOk} style={{ marginBottom: 0 }}>
          Your payment is being processed. It can take a minute to show; you&rsquo;ll get a receipt by email.
        </div>
      )}
    </div>
  )
}
