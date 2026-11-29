// App (push) class reminder lead times, studio default and per class (spec 07 §7.7b).
// The API accepts 0 (off) or 15–1440 minutes. Separate from the reminder email.
export const APP_REMINDER_CHOICES = [
  { minutes: 15, label: '15 minutes before' },
  { minutes: 30, label: '30 minutes before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 120, label: '2 hours before' },
  { minutes: 180, label: '3 hours before' },
  { minutes: 360, label: '6 hours before' },
  { minutes: 720, label: '12 hours before' },
  { minutes: 1440, label: '1 day before' },
]

export function appReminderLabel(minutes: number): string {
  if (minutes === 0) return 'Off'
  return APP_REMINDER_CHOICES.find(c => c.minutes === minutes)?.label ?? `${minutes} minutes before`
}

/** Off, the choices, plus the current value if it isn't one of them (set via the API). */
export function appReminderOptions(current: number | null | undefined) {
  const list = current == null || current === 0 || Number.isNaN(current) || APP_REMINDER_CHOICES.some(c => c.minutes === current)
    ? APP_REMINDER_CHOICES
    : [...APP_REMINDER_CHOICES, { minutes: current, label: appReminderLabel(current) }].sort((a, b) => a.minutes - b.minutes)
  return [{ minutes: 0, label: 'Off' }, ...list]
}
