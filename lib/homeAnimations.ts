// The yoga animation of the day, under the greeting on the member's Home page. Everyone sees the
// same one on the same day, so it's something to talk about before class. Purely decoration.
// The drawings are in app/components/animations/scenes.tsx. To add one, draw it there and list it here.

/** One a day, in this order, then round again. */
const DAILY = [
  { id: 'warriors', label: 'Warrior 1, 2, 3… fight!' },
  { id: 'dog', label: 'Downward dog, upward dog' },
  { id: 'camel', label: 'The last straw' },
  { id: 'headstand', label: 'Headstand, nearly' },
  { id: 'penguin', label: 'Penguin slide' },
  { id: 'mountain', label: 'Mountain pose' },
  { id: 'wheel', label: 'Wheel pose, rolls away' },
  { id: 'cat', label: 'Cat-cow, by a cat' },
  { id: 'leap', label: 'Hanuman’s leap', story: 'The splits are named after Hanuman, who crossed the sea to Lanka in one giant leap.' },
  { id: 'chair', label: 'Invisible chair' },
  { id: 'rabbit', label: 'Rabbit pose' },
  { id: 'lion', label: 'Cat’s got your tongue' },
  { id: 'inchworm', label: 'Cobra turns inchworm' },
  { id: 'crow', label: 'Crow fails crow pose' },
  { id: 'plough', label: 'Plough pose' },
  { id: 'bows', label: 'Bow pose, string snaps' },
  { id: 'frog', label: 'Mindful frog' },
  { id: 'pigeon', label: 'Pigeon spots a crumb' },
  { id: 'nodding', label: 'Nodding off' },
  { id: 'peacock', label: 'Peacock pose' },
  { id: 'sagesCow', label: 'The sage’s cow', story: 'Side plank is named after the sage Vasistha. Vishvamitra wanted his wish-granting cow, but she wouldn’t go.' },
  { id: 'handstand', label: 'Handstand walk' },
  { id: 'elephant', label: 'Elephant pose' },
  { id: 'ghost', label: 'Out-of-body savasana' },
  { id: 'phone', label: 'Phone in savasana' },
  { id: 'cobra', label: 'Cool cobra' },
  { id: 'eagle', label: 'The eagle has landed' },
  { id: 'tree', label: 'Wobbly tree pose' },
  { id: 'banana', label: 'Banana stretch' },
  { id: 'scorpion', label: 'Ticklish scorpion' },
  { id: 'plank', label: 'Cat on your plank' },
  { id: 'dancer', label: 'Dancer’s pose, nearly' },
  { id: 'tortoise', label: 'Slow flow' },
  { id: 'fishTwist', label: 'The fish who listened', story: 'Matsyendra’s twist: in the story, a fish overheard the first yoga lesson and became a great teacher.' },
  { id: 'crowToHeadstand', label: 'Crow to headstand' },
  { id: 'flamingo', label: 'Smug flamingo' },
  { id: 'firefly', label: 'Firefly lights up' },
  { id: 'mat', label: 'Runaway mat' },
  { id: 'savasana', label: 'Savasana snooze' },
  { id: 'sun', label: 'Sun salutation' },
  { id: 'puppy', label: 'Playful puppy, puppy pose' },
] as const
/** Takes over from the day's animation on one day in 50, for everyone. */
const RARE = { id: 'zen', label: 'Too much zen' } as const
/** A member's own: the day they reach another 100 classes. */
const MILESTONE = { id: 'milestone', label: 'Every 100 classes' } as const

export const ANIMATIONS = [...DAILY, RARE, MILESTONE] as const
/** The line under the poses named after a legend. */
export const storyOf = (id: AnimationId): string | null =>
  ANIMATIONS.flatMap(a => (a.id === id && 'story' in a ? [a.story] : []))[0] ?? null

export type AnimationId = (typeof ANIMATIONS)[number]['id']

const RARE_EVERY_DAYS = 50
const MILESTONE_EVERY = 100

/** Days since 1970 on the studio's calendar, so it changes at the studio's midnight for everyone. */
function studioDay(timeZone: string | null, now: Date): number {
  let y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate()
  try {
    const parts = new Intl.DateTimeFormat('en-AU', { timeZone: timeZone || undefined, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now)
    const part = (type: string) => Number(parts.find(p => p.type === type)?.value)
    y = part('year'); m = part('month'); d = part('day')
  } catch { /* unknown time zone: use the device's date */ }
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

interface Seen { day: number; milestone: number; milestoneDay: number }

export interface HomeAnimation {
  id: AnimationId
  /** True the first time it's shown that day: it plays by itself. After that it waits for a tap. */
  play: boolean
}

/**
 * What to show on this visit. Reaching another 100 classes replaces the day's animation for that
 * member until midnight. What has been seen is remembered on this device only.
 */
export function todaysAnimation(m: { orgId: string; attendedTotal: number; timeZone: string | null }, now = new Date()): HomeAnimation {
  const day = studioDay(m.timeZone, now)
  const shared: AnimationId = day % RARE_EVERY_DAYS === 0 ? RARE.id : DAILY[day % DAILY.length].id
  const reached = Math.floor(m.attendedTotal / MILESTONE_EVERY) * MILESTONE_EVERY
  try {
    const key = `calastudio_home_animation_${m.orgId}`
    const raw = localStorage.getItem(key)
    const saved: Seen | null = raw ? JSON.parse(raw) : null
    // First time on this device: only celebrate a hundred they're on right now, not an old one.
    const celebrated = saved?.milestone ?? (m.attendedTotal === reached ? 0 : reached)
    const newMilestone = reached > celebrated
    const milestoneDay = newMilestone ? day : saved?.milestoneDay ?? 0
    localStorage.setItem(key, JSON.stringify({ day, milestone: Math.max(celebrated, reached), milestoneDay } satisfies Seen))
    return { id: milestoneDay === day ? MILESTONE.id : shared, play: newMilestone || saved?.day !== day }
  } catch {
    return { id: shared, play: true } // storage is blocked
  }
}
