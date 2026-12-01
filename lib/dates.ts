// Shared date formatting. House style for a plain date is dd-mmm-yyyy (e.g. 05-Sep-2026)
// — unambiguous across locales. Times are always "9:00 am" (see formatTime).
//
// Every formatter takes an optional IANA `timeZone`. Pass the studio's timezone for class times
// and anything else tied to the studio's clock: without it the runtime's zone is used, which on
// the server (Vercel) is UTC and in the browser is wherever the visitor is. Omit it for date-only
// values like '2026-09-05' (join dates, expiry dates) — those aren't instants.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

type DateInput = string | number | Date

function toDate(input: DateInput): Date | null {
  const d = input instanceof Date ? input : new Date(input)
  return isNaN(d.getTime()) ? null : d
}

// An unknown zone throws in Intl; fall back to the runtime zone rather than crash a page.
export function safeZone(timeZone: string | null | undefined): string | undefined {
  if (!timeZone) return undefined
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return timeZone
  } catch {
    return undefined
  }
}

/** Calendar day/month/year of `d` as seen in `timeZone` (runtime zone if omitted). */
function ymd(d: Date, timeZone?: string): { y: number; m: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeZone(timeZone), year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(d)
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value)
  return { y: get('year'), m: get('month'), day: get('day') }
}

/** 05-Sep-2026 */
export function formatDate(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const { y, m, day } = ymd(d, timeZone ?? undefined)
  return `${String(day).padStart(2, '0')}-${MONTHS[m - 1]}-${y}`
}

// House style for a time of day, everywhere in the app: "9:00 am" — 12-hour, lowercase am/pm,
// always with minutes. Built from parts rather than toLocaleTimeString so it doesn't drift with the
// visitor's locale (09:00 / 9:00 AM / 9:00 a.m.) or with ICU versions (Node vs browser spacing),
// which would also trip hydration mismatches.
function clock(d: Date, timeZone?: string | null): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', minute: '2-digit', hourCycle: 'h12', timeZone: safeZone(timeZone),
  }).formatToParts(d)
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? ''
  return `${get('hour')}:${get('minute')} ${get('dayPeriod').toLowerCase()}`
}

/** 9:00 am */
export function formatTime(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  return d ? clock(d, timeZone) : ''
}

/** 9:00 am – 10:15 am */
export function formatTimeRange(start: DateInput, end: DateInput, timeZone?: string | null): string {
  return `${formatTime(start, timeZone)} – ${formatTime(end, timeZone)}`
}

/** 05-Sep-2026 9:00 am */
export function formatDateTime(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  return `${formatDate(d, timeZone)} ${formatTime(d, timeZone)}`
}

/** Sat 05-Sep-2026 */
export function formatDateWithWeekday(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const weekday = d.toLocaleDateString(undefined, { weekday: 'short', timeZone: safeZone(timeZone) })
  return `${weekday} ${formatDate(d, timeZone)}`
}

/** Sat 05-Sep-2026 9:00 am */
export function formatDateTimeWithWeekday(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  return `${formatDateWithWeekday(d, timeZone)} ${formatTime(d, timeZone)}`
}

/** '2026-09-05' — the calendar day `input` falls on in `timeZone`. Use to group by day. */
export function dayKey(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const { y, m, day } = ymd(d, timeZone ?? undefined)
  return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** "Today", "Tomorrow", else "Sat 05-Sep-2026" — relative to now, in `timeZone`. */
export function formatDayLabel(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const key = dayKey(d, timeZone)
  const now = Date.now()
  if (key === dayKey(now, timeZone)) return 'Today'
  // +24h lands on tomorrow's date in any zone (DST shifts are ≤1h, never a whole day).
  if (key === dayKey(now + 24 * 60 * 60 * 1000, timeZone)) return 'Tomorrow'
  return formatDateWithWeekday(d, timeZone)
}

// ── Admin redesign formats (design/admin-redesign handoff §3) ─────────────────────────────────
// Locale pinned to en-AU so server and browser render identically (no hydration mismatch). Pass the studio's timezone wherever the value is on the studio's clock.
const ADMIN_LOCALE = 'en-AU'

/** "7:00 am" — same as formatTime; kept as the name the admin screens use. */
export const formatClock = formatTime

/** "Sat 17 Oct", with the year only when it isn't this year: "Sat 2 Jan 2027" */
export function formatShortDate(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const zone = safeZone(timeZone)
  const { y } = ymd(d, zone)
  const thisYear = ymd(new Date(), zone).y
  const weekday = d.toLocaleDateString(ADMIN_LOCALE, { weekday: 'short', timeZone: zone })
  const { m, day } = ymd(d, zone)
  return `${weekday} ${day} ${MONTHS[m - 1]}${y === thisYear ? '' : ` ${y}`}`
}

/** Member-site day heading: "Today", "Tomorrow", else "Sunday 22 Nov" (year only when it isn't this year). */
export function formatFriendlyDay(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const label = formatDayLabel(d, timeZone)
  if (label === 'Today' || label === 'Tomorrow') return label
  const zone = safeZone(timeZone)
  const weekday = d.toLocaleDateString(ADMIN_LOCALE, { weekday: 'long', timeZone: zone })
  return `${weekday} ${formatDayMonth(d, timeZone)}`
}

/** Schedule day heading: "Today - Friday 20 Nov", "Tomorrow - Saturday 21 Nov", else "Sunday 22 Nov". */
export function formatDayHeading(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const label = formatDayLabel(d, timeZone)
  const zone = safeZone(timeZone)
  const date = `${d.toLocaleDateString(ADMIN_LOCALE, { weekday: 'long', timeZone: zone })} ${formatDayMonth(d, timeZone)}`
  return label === 'Today' || label === 'Tomorrow' ? `${label} - ${date}` : date
}

/** "11 Sep", with the year only when it isn't this year: "11 Sep 2025" */
export function formatDayMonth(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const zone = safeZone(timeZone)
  const { y, m, day } = ymd(d, zone)
  return `${day} ${MONTHS[m - 1]}${y === ymd(new Date(), zone).y ? '' : ` ${y}`}`
}

/** "Today, 7:00 am" · "Tomorrow, 7:00 am" · "Sat 17 Oct, 7:00 am" */
export function formatWhen(input: DateInput, timeZone?: string | null): string {
  const d = toDate(input)
  if (!d) return ''
  const label = formatDayLabel(d, timeZone)
  const day = label === 'Today' || label === 'Tomorrow' ? label : formatShortDate(d, timeZone)
  return `${day}, ${formatClock(d, timeZone)}`
}

/** Compact "time since": "just now", "5m ago", "3h ago", "2d ago", then falls back to 05-Sep-2026 */
export function formatRelativeShort(input: DateInput): string {
  const d = toDate(input)
  if (!d) return ''
  const secs = Math.floor((Date.now() - d.getTime()) / 1000)
  if (secs < 60) return 'just now'
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return formatDate(d)
}

// Offset of `timeZone` from UTC at instant `t` (ms), e.g. +10h for Sydney in winter.
function zoneOffsetMs(t: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeZone(timeZone), hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(t))
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value)
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second')) - t
}

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

/** The next `byDay` (MO…SU) at wall-clock `time` ("09:00") in `timeZone`, after `now`. */
export function nextWeekdayAt(byDay: string, time: string, timeZone?: string | null, now = new Date()): Date {
  const [hh, mm] = time.split(':').map(Number)
  const zone = safeZone(timeZone)
  const today = ymd(now, zone)
  for (let k = 0; k <= 7; k++) {
    const day = new Date(Date.UTC(today.y, today.m - 1, today.day + k))
    if (BYDAY[day.getUTCDay()] !== byDay) continue
    const wall = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hh || 0, mm || 0)
    // Two passes so a DST change between the guess and the answer still lands on the wall time.
    let t = wall - zoneOffsetMs(wall, zone)
    t = wall - zoneOffsetMs(t, zone)
    if (t > now.getTime()) return new Date(t)
  }
  return new Date(now.getTime() + 7 * 864e5)
}

/** A wall-clock date ("2026-12-01") and time ("23:59") in the studio's `timeZone`, as a UTC instant. */
export function zonedWallToUtc(date: string, time: string, timeZone?: string | null): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = (time || '00:00').split(':').map(Number)
  const zone = safeZone(timeZone)
  const wall = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0)
  // Two passes so a DST change between the guess and the answer still lands on the wall time.
  let t = wall - zoneOffsetMs(wall, zone)
  t = wall - zoneOffsetMs(t, zone)
  return new Date(t)
}

/** A UTC instant as the studio's wall-clock { date: "yyyy-mm-dd", time: "HH:mm" }, for date/time inputs. */
export function utcToZonedWall(input: DateInput, timeZone?: string | null): { date: string; time: string } {
  const t = new Date(input).getTime()
  const local = new Date(t + zoneOffsetMs(t, safeZone(timeZone)))
  const p = (n: number) => String(n).padStart(2, '0')
  return {
    date: `${local.getUTCFullYear()}-${p(local.getUTCMonth() + 1)}-${p(local.getUTCDate())}`,
    time: `${p(local.getUTCHours())}:${p(local.getUTCMinutes())}`,
  }
}

/** How long ago a past moment was, by calendar day in `timeZone`: "today", "yesterday", "3 days ago",
 *  "2 weeks ago", "4 months ago", "over a year ago". */
export function formatDaysAgo(input: DateInput, timeZone?: string | null, now = new Date()): string {
  const a = dayKey(input, timeZone), b = dayKey(now, timeZone)
  if (!a || !b) return ''
  const days = Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`
  if (days < 365) return `${Math.floor(days / 30)} months ago`
  return 'over a year ago'
}
