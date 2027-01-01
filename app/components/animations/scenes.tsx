// The drawings. Each sits on a 340 × 84 stage with the ground at y = 78. The markup is the final
// resting pose; the movement is in animations.module.css. Joints rotate about their own (0, 0),
// so each one sits inside a <g transform="translate(…)">.

import type { CSSProperties, ReactNode } from 'react'
import type { AnimationId } from '@/lib/homeAnimations'
import s from './animations.module.css'
import { EXTRA } from './scenesExtra'
import { FLOW } from './scenesFlow'
import { TWELVE } from './scenesTwelve'

const At = ({ x = 0, y = 0, children }: { x?: number; y?: number; children: ReactNode }) =>
  <g transform={`translate(${x} ${y})`}>{children}</g>

const cx = (...names: string[]) => names.join(' ')
const DARK = '#2C2C2C'

const tree = (
  <At x={170} y={78}><g className={s.treeBody}>
    <path className={s.limb} d="M-4 -2H3M0 -2V-50" />
    <At y={-29}><path className={cx(s.limb, s.treeLeg)} d="M0 0L15 8L2 14" /></At>
    <At y={-46}><path className={cx(s.limb, s.treeArmL)} d="M0 0V-27" transform="rotate(-14)" /></At>
    <At y={-46}><path className={cx(s.limb, s.treeArmR)} d="M0 0V-27" transform="rotate(14)" /></At>
    <circle cy={-58} r={6.5} fill="currentColor" />
  </g></At>
)

const dog = (
  <At x={205} y={77}><g className={s.dogWalk}><g className={s.dogHips} transform="translate(0 16)">
    <At x={3} y={-26}><g className={s.dogHind} transform="rotate(-72)"><path className={cx(s.line, s.dogStepB)} stroke="#854F0B" strokeWidth={6} d="M0 0V23" /></g></At>
    <At y={-26}><g className={s.dogBow} transform="rotate(28)">
      <At x={-31}><g className={s.dogReach} transform="rotate(-28)"><path className={cx(s.line, s.dogStepA)} stroke="#854F0B" strokeWidth={6} d="M0 0V23" /></g></At>
      <At x={3} y={-4}><path className={cx(s.line, s.dogTail)} stroke="#BA7517" strokeWidth={5} d="M0 0Q10 -4 12 -16" /></At>
      <path className={s.line} stroke="#BA7517" strokeWidth={16} d="M0 0H-34" />
      <At x={-35}><g className={s.dogReach} transform="rotate(-28)"><path className={cx(s.line, s.dogStepB)} stroke="#BA7517" strokeWidth={6} d="M0 0V23" /></g></At>
      <At x={-36} y={-3}><g className={s.dogHead} transform="rotate(8)">
        <path className={s.line} stroke="#BA7517" strokeWidth={11} d="M0 0L-6 -11" />
        <path className={s.line} stroke="#1D9E75" strokeWidth={4} d="M-8 1L3 -5" />
        <circle cx={-9} cy={-16} r={9.5} fill="#BA7517" />
        <path className={s.line} stroke="#BA7517" strokeWidth={8} d="M-13 -13H-21" />
        <circle cx={-25} cy={-15} r={2.8} fill={DARK} />
        <circle cx={-13} cy={-19} r={1.7} fill={DARK} />
        <path d="M-5 -22Q5 -20 2 -8Q-4 -8 -5 -22Z" fill="#854F0B" />
      </g></At>
    </g></At>
    <At y={-26}><g className={s.dogHind} transform="rotate(-72)"><path className={cx(s.line, s.dogStepA)} stroke="#BA7517" strokeWidth={7} d="M0 0V22" /></g></At>
  </g></g></At>
)

// The headstand: `fall` topples it over, without it the pose is held (100 classes).
const headstandFigure = (fall: boolean) => (
  <g className={fall ? s.fall : s.proud} transform={fall ? 'translate(0 -7) rotate(94)' : undefined}>
    <At y={-17}><path className={fall ? cx(s.limb, s.fallArmR) : s.limb} d="M0 0L11 8L9 15" transform={fall ? 'rotate(28)' : undefined} /></At>
    <path className={s.limb} d="M0 -14V-38" />
    <At y={-38}><path className={fall ? cx(s.limb, s.fallLegL) : s.limb} d="M0 0L-2 -30" transform={fall ? 'rotate(-6)' : undefined} /></At>
    <At y={-38}><path className={fall ? cx(s.limb, s.fallLegR) : s.limb} d="M0 0L2 -30" /></At>
    <At y={-17}><path className={fall ? cx(s.limb, s.fallArmL) : s.limb} d="M0 0L-11 8L-9 15" transform={fall ? 'rotate(60)' : undefined} /></At>
    <circle cy={-7} r={7} fill="currentColor" />
  </g>
)

const headstand = (
  <At x={140} y={78}>
    {headstandFigure(true)}
    {[[14, -16], [40, 4], [66, 18]].map(([x, drift]) => (
      <At key={x} x={x} y={-3}><circle className={s.puff} style={{ '--x': `${drift}px` } as CSSProperties} r={5.5} /></At>
    ))}
  </At>
)

const CONFETTI = ['#1D9E75', '#EF9F27', '#D4537E', '#378ADD', '#D85A30']
const milestone = (
  <>
    <At x={170} y={80}>{headstandFigure(false)}</At>
    <At x={170} y={34}>
      {Array.from({ length: 36 }, (_, i) => {
        // Spread evenly by the golden angle, so it looks scattered but is the same every time.
        const angle = i * 2.39996
        const reach = 45 + ((i * 37) % 100)
        return (
          <rect key={i} className={s.confetti} width={i % 3 ? 7 : 5} height={i % 3 ? 4 : 5} rx={1} fill={CONFETTI[i % 5]} style={{
            '--x': `${Math.round(Math.cos(angle) * reach * 1.1)}px`,
            '--y': `${Math.round(Math.sin(angle) * 30 + 12)}px`,
            '--r': `${(i * 83) % 720 - 360}deg`,
            animationDelay: `${(i % 7) * 0.05 + 0.5}s`,
          } as CSSProperties} />
        )
      })}
    </At>
  </>
)

const handstand = (
  <At x={285} y={77}><g className={s.walk}><At y={-35}><g className={s.walkFlip} transform="rotate(180)"><At y={35}>
    <At y={-22}><path className={cx(s.limb, s.walkArmA)} d="M0 0L-9 11L-6 21" /></At>
    <At y={-22}><path className={cx(s.limb, s.walkArmB)} d="M0 0L9 11L6 21" /></At>
    <path className={s.limb} d="M0 -22V-44" />
    <At y={-44}><path className={cx(s.limb, s.walkLegs)} d="M0 0L-7 -12L-3 -25M0 0L7 -12L5 -25" /></At>
    <circle cy={-11} r={6} fill="currentColor" />
  </At></g></At></g></At>
)

const mat = (
  <At x={125} y={74}>
    <rect className={s.matSheet} width={116} height={4} rx={2} fill="#7F77DD" transform="scale(0 1)" />
    <At x={2} y={-5}><g className={s.matRoll}>
      <circle r={9} fill="#7F77DD" />
      <path className={s.line} stroke="#CECBF6" strokeWidth={2} d="M0 0A2.500 2.500 0 0 1 4 2A5 5 0 1 1 -3 -4" />
    </g></At>
  </At>
)

const savasana = (
  <>
    <rect x={112} y={75} width={118} height={4} rx={2} fill="#7F77DD" />
    <circle cx={128} cy={67} r={7.5} fill="currentColor" />
    <path className={s.line} stroke="currentColor" strokeWidth={6} d="M140 71H220" />
    <At x={160} y={71}><ellipse className={s.breathe} rx={16} ry={6} fill="currentColor" /></At>
    {[0, 1, 2].map(i => (
      <At key={i} x={134} y={52}><path className={cx(s.line, s.snore)} style={{ animationDelay: `${i * 1.6}s` }} stroke="#378ADD" strokeWidth={2.5} d="M0 0H8L0 9H8" /></At>
    ))}
  </>
)

const ORANGE = '#D85A30'
const cat = (
  <At x={88} y={-5}>
    <path className={s.line} stroke={ORANGE} strokeWidth={6} d="M56 60V80M64 62V80M102 62V80M110 60V80" />
    <path className={s.line} stroke={ORANGE} strokeWidth={5} d="M112 56Q130 54 126 34" />
    {/* The back is two halves, hinged at the shoulders and the hips, that meet in the middle. */}
    <At x={58} y={56}><path className={cx(s.line, s.catFront)} stroke={ORANGE} strokeWidth={15} d="M0 0H26" /></At>
    <At x={108} y={56}><path className={cx(s.line, s.catBack)} stroke={ORANGE} strokeWidth={15} d="M0 0H-26" /></At>
    <At x={54} y={54}><g className={s.catHead}>
      <circle cx={-12} cy={-6} r={11} fill={ORANGE} />
      <path d="M-22 -11L-21 -24L-12 -16ZM-10 -16L-3 -24L-2 -11Z" fill={ORANGE} />
      <circle cx={-16} cy={-7} r={1.8} fill={DARK} /><circle cx={-9} cy={-7} r={1.8} fill={DARK} />
    </g></At>
  </At>
)

const crow = (
  <At x={155} y={78}><g className={s.crow}>
    <path className={s.line} stroke="#EF9F27" strokeWidth={3} d="M-4 -1V-16M5 -1V-16" />
    <ellipse cy={-27} rx={17} ry={13} fill="#534AB7" />
    <path d="M-12 -31L-31 -24L-13 -20Z" fill="#534AB7" />
    <circle cx={12} cy={-42} r={10} fill="#534AB7" />
    <path d="M20 -46L34 -41L20 -37Z" fill="#EF9F27" />
    <circle cx={15} cy={-44} r={2.4} fill="#fff" />
  </g></At>
)

const rabbit = (
  <At x={165} y={78}><g className={s.rabbitIn}><g className={s.rabbitHop}>
    <ellipse cx={-5} cy={-3} rx={10} ry={3.5} fill="#878787" />
    <g className={s.rabbitBody}>
      <circle cx={-18} cy={-15} r={5.5} fill="#EFEFEF" stroke="#B3B3B3" />
      <ellipse cy={-16} rx={18} ry={13} fill="#B3B3B3" />
      <At x={13} y={-20}><g className={s.rabbitHead}>
        <ellipse cx={2} cy={-23} rx={3.6} ry={12} fill="#878787" transform="rotate(-8 2 -12)" />
        <At x={7} y={-12}><g className={s.rabbitEar} transform="rotate(38)">
          <ellipse cy={-11} rx={3.8} ry={12} fill="#B3B3B3" /><ellipse cy={-11} rx={1.8} ry={8} fill="#F4C0D1" />
        </g></At>
        <circle cx={6} cy={-6} r={9} fill="#B3B3B3" />
        <circle cx={10} cy={-8} r={1.6} fill={DARK} /><circle cx={15} cy={-5} r={1.8} fill="#D4537E" />
      </g></At>
    </g>
    <ellipse cx={12} cy={-3} rx={5} ry={3} fill="#878787" />
  </g></g></At>
)

const BLUE = '#185FA5'
const peacock = (
  <At x={170} y={54}><g className={s.peaBody}>
    <At x={-6} y={2}><g className={s.peaFan}>
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i} transform={`rotate(${-100 + i * 16})`}>
          <path d="M0 0Q-7 -28 0 -44Q7 -28 0 0Z" fill={i % 2 ? '#0F6E56' : '#1D9E75'} />
          <circle cy={-37} r={4} fill="#EF9F27" /><circle cy={-37} r={2} fill={BLUE} />
        </g>
      ))}
    </g></At>
    <At x={-10}><path className={s.peaTail} d="M0 -5Q-34 -6 -60 5Q-34 14 0 6Z" fill="#0F6E56" transform="scale(0)" /></At>
    <At x={-2} y={7}><path className={cx(s.line, s.peaLegs)} stroke="#BA7517" strokeWidth={2.5} d="M-3 0V16H1M4 0V16H8" /></At>
    <ellipse rx={16} ry={10} fill={BLUE} />
    <path className={s.line} stroke={BLUE} strokeWidth={8} d="M9 -3Q20 -8 17 -22" />
    <circle cx={18} cy={-24} r={5.5} fill={BLUE} />
    <path d="M22 -26L30 -23L22 -21Z" fill="#EF9F27" /><circle cx={19.5} cy={-25} r={1.4} fill="#fff" />
    <path className={s.line} stroke="#1D9E75" strokeWidth={1.5} d="M17 -29L13 -36M18 -29V-37M19 -29L23 -36" />
    <At x={6} y={5}><path className={cx(s.line, s.peaWings)} stroke="#378ADD" strokeWidth={5} d="M0 0L5 17H10M-6 1L-1 17H4" transform="scale(1 0)" /></At>
  </g></At>
)

const PINK = '#ED93B1'
const flamingo = (
  <At x={88} y={-9}>
    <ellipse cx={82} cy={88} rx={32} ry={4} fill="#85B7EB" />
    <path className={s.line} stroke="#D4537E" strokeWidth={3} d="M80 54V87" />
    <At x={88} y={54}><path className={cx(s.line, s.flaLeg)} stroke="#993556" strokeWidth={3} d="M0 0V17L-4 32" transform="rotate(-105)" /></At>
    <ellipse cx={86} cy={48} rx={20} ry={12} fill={PINK} />
    <At x={70} y={46}><g className={s.flaNeck}>
      <path className={s.line} stroke={PINK} strokeWidth={6} d="M0 0Q-18 -6 -7 -16Q1 -23 -7 -28" />
      <path d="M-10 -32L-22 -23L-10 -23Z" fill={DARK} /><circle cx={-8} cy={-28} r={6} fill={PINK} /><circle cx={-9} cy={-29} r={1.5} fill={DARK} />
    </g></At>
  </At>
)

const tortoise = (
  <At x={170} y={-8}><g className={s.tortoise}>
    <path className={cx(s.line, s.tortoiseStep)} stroke="#97C459" strokeWidth={7} d="M-10 76V82M12 76V82" />
    <g className={s.tortoiseHead}>
      <path className={s.line} stroke="#97C459" strokeWidth={7} d="M18 73L32 64" />
      <circle cx={34} cy={61} r={7} fill="#97C459" /><circle cx={36} cy={59} r={1.6} fill={DARK} />
    </g>
    <path d="M-22 76A23 23 0 0 1 24 76Z" fill="#3B6D11" />
  </g></At>
)

const zen = (
  <>
    <At x={170} y={79}><ellipse className={s.zenShadow} rx={28} ry={3.5} fill="#878787" opacity={0.5} /></At>
    <At x={90} y={-7}><g className={s.zen}>
      <path className={s.limb} d="M80 52V74M80 75L58 80L82 83M80 75L102 80L78 83M80 56L66 66L59 76M80 56L94 66L101 76" />
      <circle cx={80} cy={42} r={7.5} fill="currentColor" />
    </g></At>
  </>
)

const crowToHeadstand = (
  <At x={170} y={78}><g className={s.cthLift}><At y={-17}>
    <path className={cx(s.limb, s.cthArms)} d="M0 0L-10 9L-8 17M0 0L10 9L8 17" />
    <g className={s.cthTorso}>
      <path className={s.limb} d="M0 0V-21" />
      <At y={-21}><g className={s.cthThigh}>
        <path className={s.limb} d="M0 0V-15" />
        <At y={-15}><path className={cx(s.limb, s.cthShin)} d="M0 0V-15" /></At>
      </g></At>
    </g>
    <circle className={s.cthHead} cy={10} r={6.5} fill="currentColor" />
  </At></g></At>
)

const WOOD = '#BA7517'
const chair = (
  <At x={175} y={77}>
    <path className={cx(s.line, s.chairIn)} stroke={WOOD} strokeWidth={4} d="M-26 0V-42M-26 -15H-4V0" />
    <g className={s.chairShake}>
      <path className={s.limb} d="M7 0H1L4 -18L-14 -21L-11 -43" />
      <At x={-11} y={-41}><path className={cx(s.limb, s.chairArms)} d="M0 0L22 -9" transform="rotate(58)" /></At>
      <circle cx={-9} cy={-53} r={6.5} fill="currentColor" />
      {[0, 1, 2].map(i => <At key={i} x={-2} y={-57}><circle className={s.sweat} style={{ animationDelay: `${0.5 + i * 0.75}s` }} r={2.2} fill="#378ADD" /></At>)}
    </g>
  </At>
)

const plank = (
  <At x={170} y={76}>
    <At x={44}><g className={s.plankBody}><At x={-44}>
      <path className={s.limb} d="M44 0V-4L-22 -22" />
      <circle cx={-32} cy={-26} r={6.5} fill="currentColor" />
    </At></g></At>
    <path className={s.limb} d="M-28 0H-22V-20" />
    <At x={10} y={-15}><g className={s.plankCat}>
      <At x={9} y={-4}><path className={cx(s.line, s.plankTail)} stroke={ORANGE} strokeWidth={4} d="M0 0Q12 0 10 -12" /></At>
      <ellipse cx={1} cy={-9} rx={10} ry={9} fill={ORANGE} />
      <circle cx={-5} cy={-21} r={8} fill={ORANGE} />
      <path d="M-12 -24L-11 -34L-5 -28ZM-4 -28L2 -34L2 -23Z" fill={ORANGE} />
      <path className={s.line} stroke={DARK} strokeWidth={1.6} d="M-10 -22Q-8.500 -20 -7 -22M-4 -22Q-2.500 -20 -1 -22" />
    </g></At>
  </At>
)

const phone = (
  <>
    <rect x={112} y={75} width={118} height={4} rx={2} fill="#7F77DD" />
    <path className={s.line} stroke="currentColor" strokeWidth={6} d="M180 71H222" />
    <At x={180} y={71}><g className={s.phoneSitUp}>
      <path className={s.line} stroke="currentColor" strokeWidth={6} d="M0 0H-38" />
      <circle cx={-51} cy={-4} r={7.5} fill="currentColor" />
    </g></At>
    <At x={258} y={70}>
      <g className={s.phoneBuzz}>
        <rect x={-7} y={-16} width={15} height={24} rx={3} fill="#444441" stroke="#B3B3B3" />
        <rect x={-4.5} y={-12} width={10} height={15} rx={1} fill="#5DCAA5" />
      </g>
      <path className={cx(s.line, s.phoneRing)} stroke="#D85A30" strokeWidth={2.5} d="M-13 -14Q-17 -5 -13 4M-19 -18Q-25 -5 -19 8M14 -14Q18 -5 14 4M20 -18Q26 -5 20 8" />
    </At>
  </>
)

const GREEN = '#639922'
const cobra = (
  <At x={165} y={77}>
    <ellipse cx={4} cy={-5} rx={34} ry={6} fill="#3B6D11" />
    <ellipse cx={2} cy={-13} rx={25} ry={5.5} fill={GREEN} />
    <At y={-16}><g className={s.cobraRise}>
      <path className={s.line} stroke={GREEN} strokeWidth={9} d="M0 0Q-9 -12 1 -28" />
      <ellipse cx={1} cy={-31} rx={12} ry={14} fill={GREEN} />
      <ellipse cx={1} cy={-28} rx={6} ry={9} fill="#C0DD97" />
      <circle cx={2} cy={-43} r={8} fill={GREEN} />
      <At x={9} y={-40}><path className={cx(s.line, s.cobraTongue)} stroke="#E24B4A" strokeWidth={2} d="M0 0H9L13 -3M9 0L13 3" /></At>
      <circle cx={0} cy={-45} r={1.5} fill={DARK} /><circle cx={6} cy={-45} r={1.5} fill={DARK} />
      <path className={s.cobraShades} fill={DARK} stroke="#B3B3B3" strokeWidth={0.8} d="M-7 -48H11V-45Q10 -41 6.500 -41Q3 -41 2.500 -45H1.500Q1 -41 -2.500 -41Q-6 -41 -7 -45Z" />
    </g></At>
  </At>
)

const frog = (
  <At x={140} y={78}>
    <g className={s.frogGulp}>
      <ellipse cy={-21} rx={15} ry={17} fill={GREEN} />
      <ellipse cy={-18} rx={9} ry={12} fill="#C0DD97" />
      <path className={s.line} stroke="#3B6D11" strokeWidth={8} d="M-9 -7L-24 -5L2 -4M9 -7L24 -5L-2 -4" />
      <path className={s.line} stroke={GREEN} strokeWidth={5} d="M-12 -30L-22 -19L-22 -10M12 -30L22 -19L22 -10" />
      <circle cx={-9} cy={-51} r={7} fill={GREEN} /><circle cx={9} cy={-51} r={7} fill={GREEN} />
      <ellipse cy={-42} rx={19} ry={11} fill={GREEN} />
      <path className={s.line} stroke="#173404" strokeWidth={2} d="M-12 -51Q-9 -48 -6 -51M6 -51Q9 -48 12 -51M-10 -40Q0 -33 10 -40" />
      <g className={s.frogEyes} opacity={0}>
        <circle cx={-9} cy={-51} r={4.5} fill="#fff" /><circle cx={9} cy={-51} r={4.5} fill="#fff" />
        <circle cx={-7} cy={-51} r={2} fill={DARK} /><circle cx={11} cy={-51} r={2} fill={DARK} />
      </g>
    </g>
    <At x={9} y={-39}><path className={cx(s.line, s.frogTongue)} stroke="#D4537E" strokeWidth={4} d="M0 0H62" transform="scale(0 1)" /></At>
    <At x={71} y={-39}><g className={s.fly} opacity={0}>
      <ellipse cx={-2} cy={-5} rx={2.5} ry={5} fill="#B5D4F4" transform="rotate(-25)" /><ellipse cx={2} cy={-5} rx={2.5} ry={5} fill="#B5D4F4" transform="rotate(25)" />
      <ellipse rx={4.5} ry={3.5} fill="#5E5E5E" />
    </g></At>
  </At>
)

const banana = (
  <At x={170} y={77}><g className={s.banana}>
    <path className={s.line} stroke="#854F0B" strokeWidth={3} d="M-3 -9V0H2M6 -9V0H11" />
    <path d="M-6 -7C-21 -24 -16 -50 2 -62L8 -58C0 -46 2 -24 13 -9Q4 -2 -6 -7Z" fill="#EF9F27" />
    <path className={s.line} stroke="#633806" strokeWidth={5} d="M4 -61L7 -66" />
    <path className={s.line} stroke="#854F0B" strokeWidth={3} d="M-13 -30L-24 -40M1 -30L14 -40" />
    <circle cx={-9} cy={-38} r={1.6} fill={DARK} /><circle cx={-2} cy={-38} r={1.6} fill={DARK} />
    <path className={s.line} stroke={DARK} strokeWidth={1.8} d="M-9 -32Q-6 -29 -2 -32" />
  </g></At>
)

const penguin = (
  <At x={180} y={78}><g className={s.penguinSlide}><At y={-20}><g className={s.penguinTip}><At y={20}>
    <ellipse cx={-5} cy={-2} rx={6} ry={2.5} fill="#EF9F27" /><ellipse cx={8} cy={-2} rx={6} ry={2.5} fill="#EF9F27" />
    <ellipse cy={-20} rx={14} ry={18} fill={BLUE} />
    <ellipse cx={4} cy={-17} rx={9} ry={14} fill="#fff" />
    <circle cx={2} cy={-41} r={10} fill={BLUE} />
    <circle cx={6} cy={-39} r={5} fill="#fff" /><circle cx={6} cy={-41} r={1.7} fill={DARK} />
    <path d="M10 -41L20 -38L10 -35Z" fill="#EF9F27" />
    <At x={-9} y={-29}><path className={cx(s.line, s.penguinFlap)} stroke="#0C447C" strokeWidth={6} d="M0 0L-5 16" /></At>
  </At></g></At></g></At>
)

const GREY = '#878787'
const elephant = (
  <At x={150} y={78}>
    <At x={14}><g className={s.elephantTip}><At x={-14}>
      <path className={s.line} stroke="#5E5E5E" strokeWidth={10} d="M18 -20V-5" />
      <At x={-10} y={-20}><path className={cx(s.line, s.elephantKick)} stroke="#5E5E5E" strokeWidth={10} d="M0 0V15" /></At>
      <path className={s.line} stroke="#5E5E5E" strokeWidth={3} d="M-25 -34Q-33 -28 -31 -18" />
      <ellipse cy={-31} rx={27} ry={18} fill={GREY} />
      <path className={s.line} stroke={GREY} strokeWidth={11} d="M11 -20V-5.500" />
      <At x={-18} y={-20}><path className={cx(s.line, s.elephantKick)} stroke={GREY} strokeWidth={11} d="M0 0V14.500" /></At>
      <At x={38} y={-38}><path className={cx(s.line, s.elephantTrunk)} stroke={GREY} strokeWidth={8} d="M1 0Q13 8 8 24Q7 29 14 28" /></At>
      <circle cx={31} cy={-42} r={14} fill={GREY} />
      <ellipse cx={21} cy={-41} rx={9} ry={13} fill="#B3B3B3" />
      <circle cx={36} cy={-45} r={1.8} fill={DARK} />
    </At></g></At>
    <At x={108}><g className={s.mouse}>
      <path className={s.line} stroke="#F0997B" strokeWidth={2} d="M9 -3Q17 -2 18 -9" />
      <ellipse cy={-5} rx={10} ry={5.5} fill="#B3B3B3" /><circle cx={-5} cy={-11} r={4} fill="#F4C0D1" />
      <circle cx={-7} cy={-6} r={1.2} fill={DARK} />
    </g></At>
  </At>
)

const nodding = (
  <At x={75} y={-5}>
    <path className={s.limb} d="M80 75L58 80L82 83M80 75L102 80L78 83" />
    <At x={80} y={75}><g className={s.nodBody} transform="rotate(71)">
      <path className={s.limb} d="M0 -1V-23M0 -19L-14 -9L-20 0M0 -19L14 -9L20 0" />
      <At y={-25}><circle className={s.nodHead} cy={-8} r={7.5} fill="currentColor" /></At>
    </g></At>
    {[0, 1].map(i => (
      <At key={i} x={118} y={60}><path className={cx(s.line, s.snore)} style={{ animationDelay: `${4.6 + i * 1.5}s` }} stroke="#378ADD" strokeWidth={2.5} d="M0 0H8L0 9H8" /></At>
    ))}
  </At>
)

// Faces right; the opponent is the same figure mirrored.
const warrior = (
  <g className={s.warMove}><At y={-20}><g className={s.warHip}>
    <At><path className={cx(s.limb, s.warBackLeg)} d="M0 0L-20 20" /></At>
    <g className={s.warThigh}>
      <path className={s.limb} d="M0 0L13 3" />
      <At x={13} y={3}><path className={cx(s.limb, s.warShin)} d="M0 0V17" /></At>
    </g>
    <g className={s.warTorso} transform="rotate(20)">
      <path className={s.limb} d="M0 0V-22" />
      <At y={-20}><path className={cx(s.limb, s.warArmBack)} d="M0 0V-18" transform="rotate(62)" /></At>
      <At y={-20}><path className={cx(s.limb, s.warArmFront)} d="M0 0V-18" transform="rotate(70)" /></At>
      <circle cy={-29} r={6} fill="currentColor" />
    </g>
  </g></At></g>
)
const SPARK = 'M0 -10L2.500 -3L10 -4L4 1L7 9L0 4L-7 9L-4 1L-10 -4L-2.500 -3Z'
const warriors = (
  <>
    <At x={118} y={77}>{warrior}</At>
    <g transform="translate(222 77) scale(-1 1)" style={{ color: ORANGE }}>{warrior}</g>
    <At x={170} y={36}><path className={s.warClash} d={SPARK} fill="#EF9F27" /></At>
    <At x={170} y={44}><path className={s.warBump} d={SPARK} fill="#EF9F27" /></At>
  </>
)

// Lying on the belly facing left, hands and feet joined by the bowstring until it snaps.
const bowPerson = (
  <g className={s.bowRock}>
    <g className={s.bowTorso}>
      <path className={s.limb} d="M0 0H-24" />
      <At x={-22}><path className={cx(s.limb, s.bowArm)} d="M0 0H12" transform="rotate(-176)" /></At>
      <circle cx={-31} cy={-3} r={6.5} fill="currentColor" />
    </g>
    <g className={s.bowThigh}>
      <path className={s.limb} d="M0 0H20" />
      <At x={20}><path className={cx(s.limb, s.bowShin)} d="M0 0H18" /></At>
    </g>
    <path className={cx(s.line, s.bowString)} stroke="#BA7517" strokeWidth={2} d="M-3 -21L13 -27" />
    <At x={-3} y={-21}><path className={cx(s.line, s.bowScrapL)} stroke="#BA7517" strokeWidth={2} d="M0 0Q4 -5 7 -1T12 -4" /></At>
    <At x={13} y={-27}><path className={cx(s.line, s.bowScrapR)} stroke="#BA7517" strokeWidth={2} d="M0 0Q-4 4 -7 0T-12 3" /></At>
    <At x={5} y={-26}><path className={s.bowSnap} d={SPARK} fill="#EF9F27" /></At>
  </g>
)
const bows = (
  <>
    <g transform="translate(105 75) scale(-1 1)">{bowPerson}</g>
    <g className={s.bowLater} transform="translate(235 75)" style={{ color: ORANGE }}>{bowPerson}</g>
  </>
)

// The body is one arc: part of a circle in the pose, nearly all of it when rolling.
const wheel = (
  <At x={170} y={77}><g className={s.wheelMove}><g className={s.wheelLift} transform="translate(0 -4)"><g className={s.wheelSpin}>
    <circle className={cx(s.limb, s.wheelBody)} r={24} pathLength={360} strokeDasharray="200 160" transform="rotate(170)" />
    <g className={s.wheelHead}><circle cx={-15} cy={-8} r={6.5} fill="currentColor" /></g>
  </g></g></g></At>
)

// Feet on the left, head on the right; the body folds in the middle to inch along.
const inchworm = (
  <At x={110} y={76}><g className={s.wormMove}><g className={s.wormBack}>
    <path className={s.limb} d="M0 0H30" />
    <At x={30}><g className={s.wormFront} transform="rotate(-55)">
      <path className={s.limb} d="M0 0H30" />
      <At x={30}><g className={s.wormTip} transform="rotate(55)">
        <path className={cx(s.limb, s.wormArm)} d="M-1 2L2 24" />
        <circle cx={6} cy={-7} r={6.5} fill="currentColor" />
      </g></At>
    </g></At>
  </g></g></At>
)

export const SCENES: Record<AnimationId, ReactNode> = {
  tree, dog, headstand, handstand, mat, savasana, cat, crow, rabbit, peacock, flamingo, tortoise, zen, milestone,
  crowToHeadstand, chair, plank, phone, cobra, frog, banana, penguin, elephant, nodding, warriors, bows, wheel, inchworm,
  ...TWELVE,
  ...FLOW,
  ...EXTRA,
}
