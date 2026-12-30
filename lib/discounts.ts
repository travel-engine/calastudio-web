import { formatMoney } from './money'

// A member discount (Revenue → Discounts). The API decides which one applies and the price.
export interface MemberDiscount {
  id: string
  name: string
  member_type: string
  pass_template_ids: string[] | null // null = every pass
  result_type: 'percent_discount' | 'fixed_discount' | 'fixed_price'
  amount: number
  is_active: boolean
  show_on_pricing_page?: boolean
  // A discount higher up that covers the same members and passes, so this one is never used.
  never_used_because_of?: string | null
}

export const DISCOUNT_WHO = [
  { value: 'senior', label: 'Seniors' }, { value: 'child', label: 'Children' },
  { value: 'student', label: 'Students' }, { value: 'adult', label: 'Adults' },
]

export const discountWho = (d: Pick<MemberDiscount, 'member_type'>) =>
  DISCOUNT_WHO.find(w => w.value === d.member_type)?.label ?? d.member_type

export const discountResult = (d: Pick<MemberDiscount, 'result_type' | 'amount'>, currency: string, format = formatMoney) =>
  d.result_type === 'percent_discount' ? `${d.amount}% off`
    : d.result_type === 'fixed_discount' ? `${format(d.amount, currency)} off`
      : `Pay ${format(d.amount, currency)}`
