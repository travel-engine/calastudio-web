'use client'

import dynamic from 'next/dynamic'
import type { ComponentProps } from 'react'
import type StripeCardForm from './StripeCardForm'
import { loadChunk } from '@/lib/loadChunk'
import styles from './photofirst.module.css'

// The card form (StripeCardForm), loaded only when someone is about to pay: importing it downloads
// Stripe's own scripts, which pages like the schedule shouldn't make every visitor wait for.
const load = () => loadChunk(() => import('./StripeCardForm'))

const CardForm = dynamic(load, {
  ssr: false,
  loading: () => <div className={styles.drawerStatus} style={{ minHeight: 220 }}>Loading the card form…</div>,
})

/** Start downloading the card form early, when a payment looks likely. */
export const preloadPaymentForm = () => { load().catch(() => {}) }

export default function StripePaymentForm(props: ComponentProps<typeof StripeCardForm>) {
  return <CardForm {...props} />
}
