import { formatMoney } from '@/lib/money'

// A price with its discount shown the way big shops do: a red "-10%" badge, the price to pay, the
// normal price crossed out, and what they save. Without a discount it's just the price. The API
// decides all of it (PassPricing); this only draws it. Used on the studio site and the dashboard.

export interface DiscountedPrice {
  price: number
  // The price set on the pass. Missing on an older API: then no discount is shown.
  normal_price?: number | null
  discount_name?: string | null
  percent_off?: number | null
}

const RED = '#C10B36' // white on this is 6:1, so the badge reads on light and dark studio themes

export default function PriceTag({ value, currency, format = formatMoney, compact = false }: {
  value: DiscountedPrice
  currency: string
  format?: (amount: number, currency: string) => string
  /** One line for lists: badge, price, crossed-out price. The full size adds "You save". */
  compact?: boolean
}) {
  const { price, normal_price: normal, discount_name: name, percent_off: percent } = value
  if (normal == null || normal <= price) return <>{format(price, currency)}</>

  const badge = percent ? (
    <span style={{ background: RED, color: '#FFFFFF', borderRadius: 4, padding: compact ? '1px 6px' : '3px 8px', fontSize: compact ? 13 : 16, fontWeight: 700, lineHeight: 1.35, letterSpacing: 0, whiteSpace: 'nowrap' }}>
      <span aria-hidden>-{percent}%</span>
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>{percent}% off</span>
    </span>
  ) : null
  const was = <s style={{ fontWeight: 400 }}>{format(normal, currency)}</s>

  if (compact) return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 7px', position: 'relative' }}>
      {badge}
      <strong style={{ fontWeight: 700, color: 'var(--ink, #17201C)' }}>{format(price, currency)}</strong>
      <span style={{ fontSize: '0.92em' }}>{was}</span>
      {name && <span style={{ fontSize: '0.92em' }}>{name}</span>}
    </span>
  )

  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
      <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>{badge}<span>{format(price, currency)}</span></span>
      <span style={{ fontSize: 15, fontWeight: 400, lineHeight: 1.4, letterSpacing: 0, fontFamily: 'var(--font-body, inherit)', color: 'var(--text-meta, #5A635F)' }}>
        Normal price: {was}
      </span>
      <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.4, letterSpacing: 0, fontFamily: 'var(--font-body, inherit)', color: 'var(--ink, #17201C)' }}>
        {name ? `${name}: you` : 'You'} save {format(normal - price, currency)}
      </span>
    </span>
  )
}
