// The greeting on the member's Home tab, dressed up for Christmas and New Year.
// The decorations are hidden from screen readers and turn themselves on and off by date.

import type { CSSProperties, ReactNode } from 'react'
import styles from './FestiveGreeting.module.css'

type Season = 'christmas' | 'new-years-eve' | 'new-year' | null

/** By the studio's own date: Christmas 1–30 December, New Year's Eve, then New Year 1–2 January. */
export function festiveSeason(timeZone: string | null, now = new Date()): Season {
  let month = now.getMonth() + 1
  let day = now.getDate()
  try {
    const parts = new Intl.DateTimeFormat('en-AU', { timeZone: timeZone || undefined, month: 'numeric', day: 'numeric' }).formatToParts(now)
    month = Number(parts.find(p => p.type === 'month')?.value)
    day = Number(parts.find(p => p.type === 'day')?.value)
  } catch { /* unknown time zone: use the device's date */ }
  if (month === 12) return day === 31 ? 'new-years-eve' : 'christmas'
  return month === 1 && day <= 2 ? 'new-year' : null
}

function SantaHat() {
  return (
    <svg aria-hidden className={styles.santaHat} viewBox="0 0 30 24" width={27} height={21.6}>
      <path d="M5 18C6 9 11 3 17 3C22 3 26 7 27 13C24 10.5 22 10 20.5 10.5C22 13 22.8 15.5 23 18Z" fill="#d92d3a" />
      <path d="M17 3C22 3 26 7 27 13C24 10.5 22 10 20.5 10.5C19.5 8.5 18.5 6 17 3Z" fill="#b51f2c" />
      <rect x="2.5" y="16" width="23" height="6" rx="3" fill="#fff" stroke="#cfd6d2" strokeWidth="0.7" />
      <circle cx="26.5" cy="14" r="3" fill="#fff" stroke="#cfd6d2" strokeWidth="0.7" />
    </svg>
  )
}

function PartyHat() {
  return (
    <svg aria-hidden className={styles.partyHat} viewBox="0 0 24 28" width={21} height={24.5}>
      <path d="M12 5L20.5 25Q12 28 3.5 25Z" fill="#7c4dce" />
      <path d="M9.9 10L15.8 14L17.5 18L8.2 14Z" fill="#f5b82e" />
      <path d="M6.5 18L19.2 22L20.5 25L19 25.5L4.8 22Z" fill="#f5b82e" />
      <circle cx="12" cy="4.5" r="3.5" fill="#ef4f7f" />
    </svg>
  )
}

const SPARKS = 12
const BURSTS = [
  { left: '22%', top: '0%', delay: 0.3, reach: 24, colours: ['#f5b82e', '#ffd76a'] },
  { left: '82%', top: '15%', delay: 0.9, reach: 28, colours: ['#ef4f7f', '#f5b82e'] },
  { left: '52%', top: '-10%', delay: 1.5, reach: 26, colours: ['#2fa8e0', '#7c4dce'] },
]

/** Three bursts, once, when the greeting appears. Not shown at all when animations are turned off. */
function Fireworks() {
  return (
    <span aria-hidden className={styles.fireworks}>
      {BURSTS.map((b, i) => (
        <span key={i} className={styles.burst} style={{ left: b.left, top: b.top }}>
          {Array.from({ length: SPARKS }, (_, s) => (
            <span
              key={s}
              className={styles.spark}
              style={{
                '--turn': `${(360 / SPARKS) * s}deg`,
                '--reach': `${s % 2 ? b.reach : b.reach * 0.65}px`,
                background: b.colours[s % 2],
                animationDelay: `${b.delay}s`,
              } as CSSProperties}
            />
          ))}
        </span>
      ))}
    </span>
  )
}

/** Puts the hat on the first word only, so a long greeting can still wrap. */
function Hatted({ text, hat }: { text: string; hat: ReactNode }) {
  const [first, ...rest] = text.split(' ')
  return <><span className={styles.hatted}>{first}{hat}</span>{rest.length ? ` ${rest.join(' ')}` : ''}</>
}

export default function FestiveGreeting({ hello, name, season }: { hello: string; name: string | null; season: Season }) {
  const ending = name ? `, ${name}` : ''
  if (!season) return <>{hello}{ending}</>
  if (season === 'christmas') return <><Hatted text={hello} hat={<SantaHat />} />{ending}</>
  return (
    <span className={styles.newYear}>
      <Hatted text={season === 'new-year' ? 'Happy New Year' : hello} hat={<PartyHat />} />{ending}
      <Fireworks />
    </span>
  )
}
