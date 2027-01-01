import { formatMoney } from './money'

// A member discount (Revenue → Discounts). The API decides which one applies and the price.
export interface MemberDiscount {
  id: string
  name: string
  member_type: string
  pass_template_ids: string[] | null // null = every pass
  result_type: 'percent_discount' | 'fixed_discount' | 'fixed_price'
  amount: number
  // Loyalty (member_type 'any'): amount for every this many classes attended, up to max_amount.
  every_sessions?: number | null
  max_amount?: number | null
  is_active: boolean
  show_on_pricing_page?: boolean
  // A discount higher up that covers the same members and passes, so this one is never used.
  never_used_because_of?: string | null
}

export const LOYALTY = 'any'

// What a member gets when several discounts fit; set per studio.
export type DiscountCombine = 'first' | 'all' | 'highest' | 'lowest'
export interface DiscountSettings { combine: DiscountCombine; max_percent: number | null }

export const DISCOUNT_WHO = [
  { value: 'senior', label: 'Seniors' }, { value: 'child', label: 'Children' },
  { value: 'student', label: 'Students' }, { value: 'adult', label: 'Adults' },
  { value: 'concession', label: 'Concession card holders' },
  { value: LOYALTY, label: 'Loyal members (by classes attended)' },
]

export const discountWho = (d: Pick<MemberDiscount, 'member_type'>) =>
  d.member_type === LOYALTY ? 'Loyal members' :
  DISCOUNT_WHO.find(w => w.value === d.member_type)?.label ?? d.member_type

type Result = Pick<MemberDiscount, 'result_type' | 'amount' | 'every_sessions' | 'max_amount'>
export const discountResult = (d: Result, currency: string, format = formatMoney) =>
  d.every_sessions && d.max_amount != null
    ? d.result_type === 'percent_discount'
      ? `${d.amount}% off for every ${d.every_sessions} classes, up to ${d.max_amount}%`
      : `${format(d.amount, currency)} off for every ${d.every_sessions} classes, up to ${format(d.max_amount, currency)}`
    : d.result_type === 'percent_discount' ? `${d.amount}% off`
    : d.result_type === 'fixed_discount' ? `${format(d.amount, currency)} off`
      : `Pay ${format(d.amount, currency)}`
