'use client'

// One small yoga animation. It plays once, rests in its final pose, and plays again when tapped.
// The ones in LOOPS keep going instead, and a tap stops or starts them.
// With animations turned off on the device it just shows the final pose.

import { useState } from 'react'
import type { AnimationId } from '@/lib/homeAnimations'
import { SCENES } from './scenes'
import styles from './animations.module.css'

const LOOPS: AnimationId[] = ['sun', 'dancer']

export default function YogaAnimation({ id, label, autoPlay = false, tint }: {
  id: AnimationId
  label: string
  autoPlay?: boolean
  /** Colour of the little person; the animals keep their own colours. */
  tint?: string
}) {
  const [plays, setPlays] = useState(autoPlay ? 1 : 0)
  return (
    <button type="button" className={styles.stage} style={{ color: tint }} aria-label={label}
      onClick={() => setPlays(n => (LOOPS.includes(id) && n ? 0 : n + 1))}>
      {/* A new key restarts the animation from the beginning. */}
      <svg key={plays} className={plays ? undefined : styles.still} viewBox="0 0 340 84" aria-hidden>
        {SCENES[id]}
      </svg>
    </button>
  )
}
