'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { useBookingFlow } from '@/lib/store/bookingFlow'
import { BOOKING_RESUME_KEY } from '@/lib/bookingResume'
import { loadChunk } from '@/lib/loadChunk'
import styles from './photofirst.module.css'

// The booking window (BookingDrawerPanel) is most of the code on a schedule page, and most visitors
// are only looking. So it's fetched once the page has settled, or straight away if they tap Book or
// come back mid-booking (Google / Apple sign-in).
const load = () => loadChunk(() => import('./BookingDrawerPanel'))

const Panel = dynamic(load, {
  ssr: false,
  loading: () => (
    <div className={styles.drawerOverlay}>
      <div className={styles.drawerPanel} role="dialog" aria-modal="true" aria-label="Book a class">
        <div className={styles.drawerStatus}>Loading…</div>
      </div>
    </div>
  ),
})

export default function BookingDrawer() {
  const open = useBookingFlow(s => !!s.occurrence)
  const [resuming, setResuming] = useState(false)
  // Once opened it stays mounted, so closing and reopening works as before.
  const [opened, setOpened] = useState(false)
  if (open && !opened) setOpened(true)

  useEffect(() => {
    try { if (sessionStorage.getItem(BOOKING_RESUME_KEY)) { setResuming(true); return } } catch { /* storage unavailable */ }
    const t = setTimeout(() => { load().catch(() => {}) }, 2500)
    return () => clearTimeout(t)
  }, [])

  return open || opened || resuming ? <Panel /> : null
}
