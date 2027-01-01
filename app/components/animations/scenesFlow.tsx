// Two that keep going until they're tapped: a flowing sun salutation, and a dancer who can't
// stay up. See scenes.tsx for how the drawings work.

import type { ReactNode } from 'react'
import base from './animations.module.css'
import s from './flow.module.css'

const At = ({ x = 0, y = 0, children }: { x?: number; y?: number; children: ReactNode }) =>
  <g transform={`translate(${x} ${y})`}>{children}</g>
const cx = (...names: string[]) => names.join(' ')
const { line, limb } = base

const sun = (
  <>
    <At x={262} y={27}>
      <path className={cx(line, s.flowRays)} stroke="#EF9F27" strokeWidth={3.5} d="M0 -18V-23M-18 0H-23M18 0H23M0 18V23M12.5 -12.5L16.5 -16.5M-12.5 -12.5L-16.5 -16.5M12.5 12.5L16.5 16.5M-12.5 12.5L-16.5 16.5" />
      <circle r={13} fill="#EF9F27" />
      <path className={line} stroke="#633806" strokeWidth={2} d="M-7 -2Q-5 1 -3 -2M3 -2Q5 1 7 -2M-4 4Q0 8 4 4" />
    </At>
    <rect x={118} y={78} width={88} height={3.5} rx={1.75} fill="#1D9E75" />
    <At x={170}><g className={s.flowHip} transform="translate(0 48.5)">
      <g className={s.flowThighA} transform="rotate(-12.7)"><path className={limb} d="M0 0V14" /><At y={14}><path className={cx(limb, s.flowShinA)} d="M0 0V14" transform="rotate(21.3)" /></At></g>
      <g className={s.flowThighB} transform="rotate(-8.6)"><path className={limb} d="M0 0V14" /><At y={14}><path className={cx(limb, s.flowShinB)} d="M0 0V14" transform="rotate(21.3)" /></At></g>
      <g className={s.flowTorso} transform="rotate(0)">
        <path className={limb} d="M0 0V-22" />
        <At y={-22}>
          <g className={s.flowArmA} transform="rotate(11.2)"><path className={limb} d="M0 0V11" /><At y={11}><path className={cx(limb, s.flowForeA)} d="M0 0V11" transform="rotate(-124.1)" /></At></g>
          <g className={s.flowArmB} transform="rotate(11.2)"><path className={limb} d="M0 0V11" /><At y={11}><path className={cx(limb, s.flowForeB)} d="M0 0V11" transform="rotate(-124.1)" /></At></g>
          <g className={s.flowNeck} transform="rotate(0)"><circle cy={-8.5} r={6} fill="currentColor" /></g>
        </At>
      </g>
    </g></At>
  </>
)

const dancer = (
  <>
    <At x={210} y={70}><path className={cx(line, s.dancerThudA)} stroke="#EF9F27" strokeWidth={3} d="M-14 -12L-20 -20M0 -15V-25M14 -12L20 -20" opacity={0} /></At>
    <At x={142} y={72}><path className={cx(line, s.dancerThudB)} stroke="#EF9F27" strokeWidth={3} d="M-20 -4L-29 -8M-20 4H-30M17 -5L25 -9" opacity={0} /></At>
    <At x={165}><g className={s.dancerHip} transform="translate(0 48.5)">
      <g className={s.dancerThighA} transform="rotate(-10.8)"><path className={limb} d="M0 0V14" /><At y={14}><path className={cx(limb, s.dancerShinA)} d="M0 0V14" transform="rotate(21.7)" /></At></g>
      <g className={s.dancerThighB} transform="rotate(183.5)"><path className={limb} d="M0 0V14" /><At y={14}><path className={cx(limb, s.dancerShinB)} d="M0 0V14" transform="rotate(-70.3)" /></At></g>
      <g className={s.dancerTorso} transform="rotate(24)">
        <path className={limb} d="M0 0V-22" />
        <At y={-22}>
          <g className={s.dancerArmA} transform="rotate(-131)"><path className={limb} d="M0 0V11" /><At y={11}><path className={cx(limb, s.dancerForeA)} d="M0 0V11" transform="rotate(-7.7)" /></At></g>
          <g className={s.dancerArmB} transform="rotate(82.1)"><path className={limb} d="M0 0V11" /><At y={11}><path className={cx(limb, s.dancerForeB)} d="M0 0V11" transform="rotate(-35.4)" /></At></g>
          <g className={s.dancerNeck} transform="rotate(-20)"><circle cy={-8.5} r={6} fill="currentColor" /></g>
        </At>
      </g>
    </g></At>
  </>
)

export const FLOW = { sun, dancer }
