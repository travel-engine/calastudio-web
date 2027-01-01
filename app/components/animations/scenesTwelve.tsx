// More drawings for the library (see scenes.tsx for how they work): animals whose pose goes
// wrong, and three poses named after legends. The jokes there are the cow's and the fish's.

import type { CSSProperties, ReactNode } from 'react'
import base from './animations.module.css'
import s from './twelve.module.css'

const At = ({ x = 0, y = 0, children }: { x?: number; y?: number; children: ReactNode }) =>
  <g transform={`translate(${x} ${y})`}>{children}</g>
const cx = (...names: string[]) => names.join(' ')
const line = base.line
const limb = base.limb
const DARK = '#2C2C2C'
const Eye = ({ x, y, r = 1.6 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill={DARK} />

const WING = 'M0 0Q20 -16 38 -8Q34 0 28 2Q24 8 18 8Q10 14 0 14Z'
const eagle = (
  <At x={165} y={77}><g className={s.eagleFly}><g className={s.eagleTip} transform="translate(0 -13) rotate(88)">
    <path className={line} stroke="#EF9F27" strokeWidth={3.5} d="M-4 0V-12" />
    <At x={4} y={-12}><path className={cx(line, s.eagleLeg)} stroke="#EF9F27" strokeWidth={3.5} d="M0 0V12" transform="rotate(38)" /></At>
    <path d="M-9 -14L0 -2L9 -14Z" fill="#412402" />
    <ellipse cy={-26} rx={13} ry={16} fill="#633806" />
    <circle cy={-46} r={9.5} fill="#EFEFEF" stroke="#B3B3B3" strokeWidth={0.8} />
    <path d="M6 -48L18 -44L14 -39L6 -42Z" fill="#EF9F27" />
    <Eye x={3} y={-48} /><path className={line} stroke={DARK} strokeWidth={1.5} d="M0 -52L6 -50" />
    <At x={-9} y={-38}><g transform="scale(-1 1)"><path className={s.eagleWing} d={WING} fill="#854F0B" transform="scale(-.62 1) rotate(38)" /></g></At>
    <At x={9} y={-38}><path className={s.eagleWing} d={WING} fill="#854F0B" transform="scale(-.62 1) rotate(38)" /></At>
  </g></g></At>
)

const pigeon = (
  <At x={205} y={77}>
    <At x={27} y={-2}><path className={s.pigeonCrumb} d="M-4 1L-3 -4L2 -5L5 0L2 2Z" fill="#EF9F27" opacity={0} /></At>
    <g className={s.pigeonWalk}>
      <path className={cx(line, s.pigeonStepA)} stroke="#D4537E" strokeWidth={3} d="M-2 -13V0H4" />
      <path className={cx(line, s.pigeonStepB)} stroke="#D4537E" strokeWidth={3} d="M3 -13V0H9" />
      <g className={s.pigeonSit}>
        <path className={cx(line, s.pigeonBackLeg)} stroke="#D4537E" strokeWidth={3} d="M-6 -12L-34 -11L-38 -14" opacity={0} />
        <path d="M-12 -28L-36 -18L-34 -12L-8 -14Z" fill="#5E5E5E" />
        <ellipse cy={-21} rx={18} ry={12} fill="#878787" />
        <path d="M-12 -24Q2 -30 10 -20Q0 -10 -18 -15Z" fill="#B3B3B3" />
        <At x={11} y={-26}><g className={s.pigeonHead}>
          <path className={line} stroke="#1D9E75" strokeWidth={10} d="M0 0L4 -12" />
          <circle cx={5} cy={-17} r={7.5} fill="#5E5E5E" />
          <path d="M11 -19L20 -15L11 -14Z" fill="#EF9F27" />
          <circle cx={7} cy={-18} r={2.6} fill="#F0997B" /><Eye x={7} y={-18} r={1.3} />
        </g></At>
      </g>
    </g>
  </At>
)

const GOLD = '#EF9F27'
const lion = (
  <>
    <At x={120} y={77}>
      <At x={-22} y={-8}><path className={cx(line, s.lionTail)} stroke={GOLD} strokeWidth={4} d="M0 0Q-18 0 -18 -16" /></At>
      <ellipse cx={-4} cy={-16} rx={20} ry={16} fill={GOLD} /><ellipse cx={-6} cy={-4} rx={18} ry={4.500} fill="#BA7517" />
      <g className={s.lionHead}>
        {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={14 + 15 * Math.round(Math.cos(i * Math.PI / 6) * 1000) / 1000} cy={-40 + 15 * Math.round(Math.sin(i * Math.PI / 6) * 1000) / 1000} r={7} fill="#993C1D" />)}
        <circle cx={14} cy={-40} r={14} fill={GOLD} />
        <Eye x={12} y={-44} r={1.9} /><Eye x={21} y={-44} r={1.9} />
        <path d="M14 -40H20L17 -36Z" fill={DARK} />
        <path className={line} stroke={DARK} strokeWidth={1.6} d="M17 -36V-33Q21 -30 25 -33" />
      </g>
    </At>
    <At x={140} y={45}><path className={cx(line, s.lionTongue)} stroke="#D4537E" strokeWidth={6} d="M0 0H32" transform="scale(0 1)" /></At>
    <At x={174} y={77}><g className={s.kitten} transform="translate(38 0)">
      <path className={line} stroke="#878787" strokeWidth={4} d="M26 -5Q38 -4 35 -18" />
      <ellipse cx={17} cy={-10} rx={12} ry={10} fill="#878787" />
      <circle cx={8} cy={-24} r={9.500} fill="#878787" />
      <path d="M0 -28L0 -39L8 -32ZM8 -32L15 -39L16 -28Z" fill="#878787" />
      <Eye x={4} y={-26} /><Eye x={11} y={-26} />
      <path className={line} stroke="#F4C0D1" strokeWidth={2} d="M1 -21H6" />
    </g></At>
  </>
)

const SAND = '#C98A3E'
const camel = (
  <At x={165} y={77}>
    <g className={s.camelDrop}><At y={-33}>
      <g className={s.camelBack}>
        <At x={-22} y={2}><path className={cx(line, s.camelLegB)} stroke="#854F0B" strokeWidth={6} d="M4 0V28M-2 0V28" /></At>
        <path className={line} stroke={SAND} strokeWidth={18} d="M0 0H-22" /><path className={line} stroke={SAND} strokeWidth={3} d="M-30 -4L-36 8" />
      </g>
      <g className={s.camelFront}>
        <At x={22} y={2}><path className={cx(line, s.camelLegF)} stroke="#854F0B" strokeWidth={6} d="M-4 0V28M2 0V28" /></At>
        <path className={line} stroke={SAND} strokeWidth={18} d="M0 0H22" />
        <At x={26} y={-2}><g className={s.camelNeck}>
          <path className={line} stroke={SAND} strokeWidth={9} d="M0 0Q16 4 15 -19" />
          <ellipse cx={20} cy={-23} rx={11} ry={6.500} fill={SAND} /><path d="M10 -27L9 -34L15 -29Z" fill={SAND} />
          <path className={line} stroke={DARK} strokeWidth={1.5} d="M16 -25Q18 -23 20 -25M24 -19Q27 -18 30 -20" />
        </g></At>
      </g>
      <path d="M-15 -6Q-9 -27 0 -27Q9 -27 15 -6Z" fill={SAND} />
    </At></g>
    <At y={-61}><path className={cx(line, s.camelStraw)} stroke={GOLD} strokeWidth={2.5} d="M-9 1L9 -2" opacity={0} /></At>
    <At y={-36}><path className={cx(line, s.camelCrack)} stroke="#E24B4A" strokeWidth={3} d="M-26 -16L-34 -24M26 -16L34 -24M-32 -4H-42M32 -4H42M-14 -24L-17 -33M14 -24L17 -33" opacity={0} /></At>
  </At>
)

const firefly = (
  <At x={170} y={77}>
    <At y={-20}><circle className={s.fireGlow} r={34} fill="#FAC775" opacity={0.45} /></At>
    <g className={s.fireShake}>
      <path className={line} stroke="#5E5E5E" strokeWidth={4} d="M-9 0L-6 -18M9 0L6 -18" />
      <ellipse cx={-10} cy={-34} rx={6} ry={14} fill="#B5D4F4" transform="rotate(-38 -10 -34)" /><ellipse cx={10} cy={-34} rx={6} ry={14} fill="#B5D4F4" transform="rotate(38 10 -34)" />
      <At x={-7} y={-22}><path className={cx(line, s.fireLegL)} stroke="#5E5E5E" strokeWidth={4} d="M0 0V22" transform="rotate(118)" /></At>
      <At x={7} y={-22}><path className={cx(line, s.fireLegR)} stroke="#5E5E5E" strokeWidth={4} d="M0 0V22" transform="rotate(-118)" /></At>
      <ellipse cy={-27} rx={10} ry={12} fill="#712B13" />
      <ellipse cy={-15} rx={8} ry={7.500} fill="#B3B3B3" /><ellipse className={s.fireLight} cy={-15} rx={8} ry={7.500} fill="#F5D21F" />
      <circle cy={-44} r={9} fill="#993C1D" />
      <path className={line} stroke="#5E5E5E" strokeWidth={2} d="M-4 -52L-9 -61M4 -52L9 -61" />
      <circle cx={-4} cy={-45} r={2.800} fill="#fff" /><circle cx={4} cy={-45} r={2.800} fill="#fff" /><Eye x={-4} y={-45} r={1.3} /><Eye x={4} y={-45} r={1.3} />
      <path className={line} stroke="#fff" strokeWidth={1.5} d="M-3 -39.500H3" />
    </g>
  </At>
)

// The tail is a chain of joints that all bend by the same amount, so it curls evenly.
const scorpionTail = (left: number): ReactNode => (
  <g className={left === 1 ? s.scorpTip : s.scorpJoint} transform="rotate(38)">
    <path className={line} stroke={left % 2 ? '#993C1D' : '#D85A30'} strokeWidth={left + 4} d="M0 0H11" />
    {left > 1 ? <At x={12}>{scorpionTail(left - 1)}</At> : <path d="M10 -4L19 0L10 4Z" fill="#4A1B0C" />}
  </g>
)
const scorpion = (
  <At x={165} y={77}><g className={s.scorpGiggle}>
    <path className={line} stroke="#993C1D" strokeWidth={3} d="M-12 -8L-20 0M-4 -7L-8 0M5 -7L8 0M13 -8L19 0" />
    <At x={-16} y={-11}><g transform="rotate(-168)">{scorpionTail(7)}</g></At>
    <ellipse cx={0} cy={-11} rx={21} ry={9} fill="#D85A30" />
    <circle cx={22} cy={-13} r={9} fill="#D85A30" />
    <path className={line} stroke="#D85A30" strokeWidth={5} d="M26 -6Q38 -2 42 -10" /><path d="M38 -10Q36 -22 44 -22L44 -15L49 -20Q52 -10 42 -7Z" fill="#993C1D" />
    <path className={line} stroke={DARK} strokeWidth={1.700} d="M17 -15Q19 -18 21 -15M25 -15Q27 -18 29 -15M19 -10Q23 -5 28 -10" />
  </g><path className={cx(line, s.scorpHa)} stroke="#378ADD" strokeWidth={2} d="M58 -34V-26M58 -30H63M63 -34V-26M68 -26L71 -34L74 -26M69 -29H73M82 -46V-38M82 -42H87M87 -46V-38M92 -38L95 -46L98 -38M93 -41H97" opacity={0} /></At>
)

// Side plank is Vasistha's pose. Vishvamitra wanted his wish-granting cow; she had other ideas.
const sagesCow = (
  <>
    <At x={22} y={77}>
      <path className={limb} d="M0 -1L42 -22V0M40 -21L46 -46" />
      <circle cx={51} cy={-29} r={6.500} fill="currentColor" /><circle cx={54} cy={-37} r={3} fill="currentColor" />
      <path d="M54 -27Q62 -22 57 -14Q51 -19 50 -24Z" fill="#EFEFEF" stroke="#B3B3B3" strokeWidth={0.800} />
    </At>
    <At x={150} y={77}>
      <At x={-25} y={-32}><path className={cx(line, s.cowTail)} stroke="#B3B3B3" strokeWidth={3} d="M0 0Q-8 6 -6 20" /></At>
      <path className={line} stroke="#D1D1D1" strokeWidth={7} d="M-17 -18V-3.500M-8 -18V-3.500M10 -18V-3.500M19 -18V-3.500" />
      <rect x={-27} y={-38} width={53} height={24} rx={11} fill="#EFEFEF" stroke="#B3B3B3" strokeWidth={0.800} />
      <path d="M-14 -37Q-2 -37 -4 -28Q-12 -22 -17 -30Z" fill="#C98A3E" />
      <g className={s.cowHead}>
        <path className={line} stroke="#B3B3B3" strokeWidth={3} d="M29 -50Q26 -58 31 -60M39 -50Q43 -57 39 -60" />
        <ellipse cx={34} cy={-42} rx={9} ry={11} fill="#EFEFEF" stroke="#B3B3B3" strokeWidth={0.800} />
        <ellipse className={s.cowChew} cx={36} cy={-34} rx={8} ry={5.500} fill="#F4C0D1" />
        <path className={line} stroke={DARK} strokeWidth={1.500} d="M29 -44Q31 -42 33 -44M37 -44Q39 -42 41 -44" />
      </g>
      <path className={line} stroke="#D4537E" strokeWidth={4} strokeDasharray="0.1 6" d="M21 -36Q24 -22 32 -27" />
    </At>
    <path className={cx(line, s.cowRope)} stroke="#BA7517" strokeWidth={2} d="M182 52Q215 54 250 46" opacity={0} />
    <At x={280} y={77}><g className={s.pullLean} style={{ color: '#534AB7' }}>
      <path className={limb} d="M-7 0L0 -22L7 0" />
      <At y={-22}><g className={s.pullBow} transform="rotate(-24)">
        <path className={limb} d="M0 0V-21" />
        <At y={-18}><path className={cx(limb, s.pullArms)} d="M0 0L-10 5L-13 -4" /></At>
        <circle cy={-29} r={6.500} fill="currentColor" /><circle cx={2} cy={-37} r={3} fill="currentColor" />
      </g></At>
    </g></At>
  </>
)

const fishTwist = (
  <>
    <path d="M40 76H176Q182 76 182 84H40Z" fill="#639922" />
    <At x={95} y={74}>
      <path className={limb} d="M0 -2L-20 2L2 3M0 -2L20 2L-2 3M0 -2V-24M0 -20L-13 -9L-18 0M0 -20L13 -9L18 0" />
      <circle cy={-33} r={7} fill="currentColor" />
      {[0, 1, 2].map(i => <circle key={i} className={s.fishTalk} style={{ animationDelay: `${0.3 + i * 0.2}s` }} cx={14 + i * 7} cy={-40 - i * 2} r={2} fill="#378ADD" opacity={0} />)}
    </At>
    <At x={150} y={76}><g className={s.fishHop}><g className={s.fishTurn}>
      <path d="M0 -6L-13 2L13 2Z" fill="#993C1D" />
      <ellipse cy={-22} rx={11} ry={17} fill="#F0997B" /><path className={line} stroke="#D85A30" strokeWidth={2} d="M-6 -17Q0 -12 6 -17M-7 -10Q0 -5 7 -10" />
      <path d="M-10 -24L-21 -17L-10 -14Z" fill="#D85A30" />
      <path className={line} stroke="#D85A30" strokeWidth={5} d="M9 -22Q2 -12 -8 -13" />
      <circle cx={4} cy={-31} r={3.500} fill="#fff" /><Eye x={5} y={-31} />
      <path className={line} stroke={DARK} strokeWidth={1.500} d="M5 -25Q8 -24 10 -27" />
    </g></g></At>
    <path className={s.fishWater} d="M176 72Q186 66 196 72T216 72T236 72T256 72T276 72T296 72T316 72V84H182Q182 76 176 76Z" fill="#378ADD" />
  </>
)

const leap = (
  <>
    <path d="M85 78Q95 72 105 78T125 78T145 78T165 78T185 78T205 78T225 78V84H85Z" fill="#378ADD" />
    <path d="M10 84Q20 70 55 70T96 84Z" fill="#639922" /><path d="M190 84Q205 74 255 74T330 84Z" fill="#639922" />
    <At x={258} y={71}><g className={s.leapMove}><g style={{ color: '#D85A30' }} transform="scale(.8)">
      <path className={cx(line, s.leapTail)} stroke="currentColor" strokeWidth={3} d="M0 -2Q-20 -4 -20 -22Q-20 -32 -12 -30" />
      <path className={cx(limb, s.leapFront)} d="M0 0H30" /><path className={cx(limb, s.leapBack)} d="M0 0H-30" />
      <path className={limb} d="M0 0V-24" />
      <path className={limb} d="M0 -21L-8 -34L0 -46L8 -34Z" />
      <circle cy={-31} r={6.500} fill="currentColor" /><path d="M-5 -36L0 -45L5 -36Z" fill={GOLD} />
    </g></g></At>
  </>
)

const plough = (
  <>
    <path className={cx(line, s.ploughSoil)} stroke="#854F0B" strokeWidth={7} pathLength={100} strokeDasharray="100 100" d="M252 80Q246 74 240 80T228 80T216 80T204 80T192 80T180 80T168 80T156 80T144 80T132 80T120 80T108 80" />
    {[238, 205, 172].map((x, i) => (
      <At key={x} x={x} y={77}><g className={s.ploughFlower} style={{ animationDelay: `${4.6 + i * 0.35}s` }}>
        <path className={line} stroke="#639922" strokeWidth={2.500} d="M0 0V-17M0 -5Q6 -6 7 -11" />
        {[0, 72, 144, 216, 288].map(a => <g key={a} transform={`translate(0 -20) rotate(${a})`}><circle cy={-5} r={3.700} fill={['#D4537E', '#EF9F27', '#7F77DD'][i]} /></g>)}
        <circle cy={-20} r={2.800} fill="#FAEEDA" />
      </g></At>
    ))}
    <At x={130} y={76}><g className={s.ploughMove}>
      <circle cx={-9} cy={-6} r={6.500} fill="currentColor" /><path className={limb} d="M0 -2H20" />
      <g className={s.ploughBody} transform="rotate(-90)">
        <path className={limb} d="M2 0H26" />
        <At x={26}><path className={cx(limb, s.ploughLegs)} d="M0 0H35" transform="rotate(-135)" /></At>
      </g>
    </g></At>
  </>
)

const mountain = (
  <At x={170} y={79}>
    <path className={limb} d="M-5 -2L-3 -24V-44L-9 -38L-11 -20M5 -2L3 -24V-44L9 -38L11 -20M-3 -44H3" />
    <circle cy={-53} r={7} fill="currentColor" />
    <g className={s.snowCap}><path d="M-8 -54Q-8 -63 0 -63Q8 -63 8 -54Q5 -57 3 -54Q0 -58 -3 -54Q-5 -57 -8 -54Z" fill="#fff" stroke="#B5D4F4" strokeWidth={1.200} /></g>
    <path className={cx(line, s.snowFeet)} stroke="#B5D4F4" strokeWidth={4} d="M-30 0H30" />
    {Array.from({ length: 12 }, (_, i) => (
      <circle key={i} className={s.flake} style={{ animationDelay: `${(i * 0.37) % 2.4}s` } as CSSProperties} cx={-62 + ((i * 47) % 124)} cy={-76} r={2.200} fill="#85B7EB" opacity={0} />
    ))}
    <g className={s.climber} transform="translate(6 -62)">
      <circle cy={-9} r={2.600} fill="#D85A30" /><path className={line} stroke="#D85A30" strokeWidth={2} d="M0 -7V-3L-2 0M0 -3L2 0M0 -6L-4 -7" />
    </g>
    <At y={-62}><g className={s.flag}><path className={line} stroke="#5E5E5E" strokeWidth={1.500} d="M0 0V-13" /><path d="M0 -13L-10 -10L0 -6Z" fill="#E24B4A" /></g></At>
  </At>
)

const ghost = (
  <>
    <rect x={112} y={76} width={118} height={4} rx={2} fill="#7F77DD" />
    <circle cx={128} cy={68} r={7.500} fill="currentColor" /><path className={line} stroke="currentColor" strokeWidth={6} d="M140 72H220" />
    <At x={165} y={68}><g className={s.ghostRise}><g className={s.ghostSway}>
      <At x={-10} y={-24}><path className={cx(line, s.ghostArmL)} stroke="#85B7EB" strokeWidth={5} d="M0 0L-12 -9" /></At>
      <At x={10} y={-24}><path className={cx(line, s.ghostArmR)} stroke="#85B7EB" strokeWidth={5} d="M0 0L12 -9" /></At>
      <path d="M-13 -4V-28Q-13 -44 0 -44Q13 -44 13 -28V-4L8 -9L4 -4L0 -9L-4 -4L-8 -9Z" fill="#E6F1FB" stroke="#85B7EB" strokeWidth={1.500} />
      <ellipse cx={-4.500} cy={-31} rx={1.800} ry={2.600} fill={DARK} /><ellipse cx={4.500} cy={-31} rx={1.800} ry={2.600} fill={DARK} />
      <ellipse className={s.ghostYawn} cy={-23} rx={3} ry={2} fill={DARK} />
    </g></g></At>
  </>
)

export const TWELVE = { eagle, pigeon, lion, camel, firefly, scorpion, sagesCow, fishTwist, leap, plough, mountain, ghost }
