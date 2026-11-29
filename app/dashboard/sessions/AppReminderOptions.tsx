import { appReminderLabel, appReminderOptions } from '@/lib/appReminder'

// Options for a class's own app reminder time. '' = the studio default (Settings → Member notifications).
export function AppReminderOptions({ current, studioDefault }: { current: string; studioDefault?: number | null }) {
  const n = current !== '' ? parseInt(current, 10) : null
  return (
    <>
      <option value="">{studioDefault != null ? `Studio default (${appReminderLabel(studioDefault).replace(' before', '').replace(/^Off$/, 'off')})` : 'Studio default'}</option>
      {appReminderOptions(n).map(c => <option key={c.minutes} value={String(c.minutes)}>{c.label}</option>)}
    </>
  )
}

export const APP_REMINDER_HINT = 'When the app notification goes, for members who have them on. Separate from the reminder email.'
