// App (push) class reminder lead times, studio default and per class (spec 07 §7.7).
// The API accepts 30–1440 minutes; it skips any that would arrive between 9pm and 7am.
export const APP_REMINDER_CHOICES = [
  { minutes: 30, label: '30 minutes before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 120, label: '2 hours before' },
  { minutes: 180, label: '3 hours before' },
  { minutes: 240, label: '4 hours before' },
  { minutes: 360, label: '6 hours before' },
  { minutes: 720, label: '12 hours before' },
  { minutes: 1440, label: '1 day before' },
]

export function appReminderLabel(minutes: number): string {
  return APP_REMINDER_CHOICES.find(c => c.minutes === minutes)?.label ?? `${minutes} minutes before`
}

/** The choices, plus the current value if it isn't one of them (set via the API). */
export function appReminderOptions(current: number | null | undefined) {
  return current == null || APP_REMINDER_CHOICES.some(c => c.minutes === current)
    ? APP_REMINDER_CHOICES
    : [...APP_REMINDER_CHOICES, { minutes: current, label: appReminderLabel(current) }]
}
