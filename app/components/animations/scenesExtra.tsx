// Drawings added to the library after the first release (see scenes.tsx for how they work).

import type { ReactNode } from 'react'
import base from './animations.module.css'
import s from './extra.module.css'

const At = ({ x = 0, y = 0, children }: { x?: number; y?: number; children: ReactNode }) =>
  <g transform={`translate(${x} ${y})`}>{children}</g>
const cx = (...names: string[]) => names.join(' ')
const line = base.line
const DARK = '#2C2C2C'
const COAT = '#E3A857'
const PATCH = '#A5671B'

// Chases a ball, pounces, chases its tail, then melts into puppy pose: hips high, chest and chin
// on the floor, front paws long. The ball rolls back to its paws.
const puppy = (
  <At x={185} y={77}>
    <g className={s.puppyRun}><g className={s.puppyHop}><g className={s.puppyTurn}>
      <At x={3} y={-20}><path className={cx(line, s.puppyStepB)} stroke={PATCH} strokeWidth={5} d="M0 0V17.5" /></At>
      <At y={-20}><g className={s.puppyBow} transform="rotate(-33)">
        <At x={-21}><g className={s.puppyReach} transform="rotate(115) scale(1 1.35)"><path className={cx(line, s.puppyStepA)} stroke={PATCH} strokeWidth={5} d="M0 0V17.5" /></g></At>
        <At x={4} y={-3}><path className={cx(line, s.puppyTail)} stroke={COAT} strokeWidth={4} d="M0 0Q7 -2 7 -11" /></At>
        <path className={line} stroke={COAT} strokeWidth={13} d="M0 0H-23" />
        <path className={line} stroke={PATCH} strokeWidth={7} d="M-6 -3H-10" />
        <At x={-24}><g className={s.puppyReach} transform="rotate(115) scale(1 1.35)"><path className={cx(line, s.puppyStepB)} stroke={COAT} strokeWidth={5} d="M0 0V17.5" /></g></At>
        <At x={-25} y={-3}><g className={s.puppyHead} transform="rotate(33) translate(-5 0)">
          <path className={line} stroke="#1D9E75" strokeWidth={3.5} d="M1 7L8 1" />
          <circle r={9.5} fill={COAT} />
          <ellipse cx={-8} cy={3.5} rx={5.5} ry={4.2} fill="#FBEBD0" />
          <circle cx={-12} cy={1.5} r={2.2} fill={DARK} />
          <circle cx={-5} cy={-2.5} r={1.8} fill={DARK} />
          <At x={2} y={-7}><path className={s.puppyEar} d="M0 0Q9 1 7 12Q0 13 -1 3Z" fill={PATCH} /></At>
        </g></At>
      </g></At>
      <At y={-20}><path className={cx(line, s.puppyStepA)} stroke={COAT} strokeWidth={5.5} d="M0 0V17" /></At>
    </g></g></g>
    <g className={s.puppyBallX} transform="translate(-54 0)"><g className={s.puppyBallY}>
      <At y={-4.5}><g className={s.puppyBallSpin}>
        <circle r={5} fill="#D85A30" />
        <path className={line} stroke="#FBEBD0" strokeWidth={1.4} d="M-4 -2Q0 1 4 -2" />
      </g></At>
    </g></g>
  </At>
)

export const EXTRA = { puppy }
