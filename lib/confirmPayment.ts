import * as Sentry from '@sentry/nextjs'

// After the card form succeeds, the API asks Stripe and issues what was paid for, so the member
// doesn't have to wait for Stripe's notification to reach us.
// POST /api/organisations/{orgId}/members/me/payments/{paymentId}/confirm → { status }

/**
 * Waits for a payment to go through: asks the API to confirm it, then looks for the result
 * (the pass, booking or membership), up to `tries` times. Returns null if it still isn't there,
 * and reports that to us, since the member has paid.
 */
export async function waitForPayment<T>({ confirm, look, paymentId, what, tries = 10 }: {
  confirm: () => Promise<Response>
  look: () => Promise<T | null | undefined | false>
  paymentId?: string
  /** What they're waiting for, for our report: "pass", "booking"… */
  what: string
  tries?: number
}): Promise<T | null> {
  let status = 'unknown'
  for (let i = 0; i < tries; i++) {
    if (i > 0) await new Promise(r => setTimeout(r, 1500))
    if (status !== 'paid') {
      const res = await confirm().catch(() => null)
      const data = res?.ok ? await res.json().catch(() => null) : null
      status = data?.status ?? (res ? `http ${res.status}` : 'unreachable')
    }
    const found = await look().catch(() => null)
    if (found) return found
  }
  Sentry.captureMessage(`Paid, but the ${what} didn't appear`, { level: 'error', extra: { paymentId, status } })
  return null
}

/** The API refused a second payment because the first has gone through (409 already_paid). */
export const isAlreadyPaid = (res: Response, data: { code?: string } | null) => res.status === 409 && data?.code === 'already_paid'
