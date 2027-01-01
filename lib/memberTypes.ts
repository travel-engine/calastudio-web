// Member type (adult / child / senior / student / concession). The API decides which type applies: one set by
// staff wins, otherwise it follows the date of birth and the studio's ages in Settings.

export const MEMBER_TYPES = [
  { value: 'adult', label: 'Adult' }, { value: 'senior', label: 'Senior' },
  { value: 'student', label: 'Student' }, { value: 'child', label: 'Child' },
  { value: 'concession', label: 'Concession card holder' },
]

export const memberTypeLabel = (type: string) => MEMBER_TYPES.find(t => t.value === type)?.label ?? type

// "missing": no type and no date of birth. "check": staff set Adult but the date of birth says otherwise.
export type MemberTypeReview = 'missing' | 'check' | null

/** Limits for a date of birth input: 1900 to today. */
export function dateOfBirthLimits(): { min: string; max: string } {
  const d = new Date()
  const two = (n: number) => String(n).padStart(2, '0')
  return { min: '1900-01-01', max: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` }
}

/** The optional date of birth typed at sign-up, kept until the email address is confirmed. */
export function dateOfBirthFromMetadata(meta: Record<string, unknown> | null | undefined): string | undefined {
  const v = meta?.date_of_birth
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined
}
