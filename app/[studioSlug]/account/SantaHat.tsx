// A Santa hat tipped onto the first letter of the greeting on the member's Home tab at Christmas.
// Purely decorative: it's hidden from screen readers and turns itself on and off by date.

import type { ReactNode } from 'react'

/** 1 December to 6 January, by the studio's own date. */
export function isChristmasSeason(timeZone: string | null, now = new Date()): boolean {
  let month = now.getMonth() + 1
  let day = now.getDate()
  try {
    const parts = new Intl.DateTimeFormat('en-AU', { timeZone: timeZone || undefined, month: 'numeric', day: 'numeric' }).formatToParts(now)
    month = Number(parts.find(p => p.type === 'month')?.value)
    day = Number(parts.find(p => p.type === 'day')?.value)
  } catch { /* unknown time zone: use the device's date */ }
  return month === 12 || (month === 1 && day <= 6)
}

export default function SantaHat({ children }: { children: ReactNode }) {
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      {children}
      <svg
        aria-hidden viewBox="0 0 30 24" width={27} height={21.6}
        style={{ position: 'absolute', left: '-7px', top: '-11px', transform: 'rotate(-14deg)', pointerEvents: 'none' }}
      >
        <path d="M5 18C6 9 11 3 17 3C22 3 26 7 27 13C24 10.5 22 10 20.5 10.5C22 13 22.8 15.5 23 18Z" fill="#d92d3a" />
        <path d="M17 3C22 3 26 7 27 13C24 10.5 22 10 20.5 10.5C19.5 8.5 18.5 6 17 3Z" fill="#b51f2c" />
        <rect x="2.5" y="16" width="23" height="6" rx="3" fill="#fff" stroke="#cfd6d2" strokeWidth="0.7" />
        <circle cx="26.5" cy="14" r="3" fill="#fff" stroke="#cfd6d2" strokeWidth="0.7" />
      </svg>
    </span>
  )
}
