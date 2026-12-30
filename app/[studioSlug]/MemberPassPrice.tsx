'use client'

import { useEffect, useState } from 'react'
import PriceTag, { type DiscountedPrice } from '@/app/components/PriceTag'
import { createClient } from '@/lib/supabase'

// A pass price on the studio's home page. The page is cached for everyone at the normal price; a
// signed-in member's own price (with any discount) replaces it. One request per studio and sign-in.
const cache = new Map<string, Promise<({ id: string } & DiscountedPrice)[]>>()

export default function MemberPassPrice({ studioSlug, passId, price, currency }: {
  studioSlug: string
  passId: string
  price: number
  currency: string
}) {
  const [mine, setMine] = useState<DiscountedPrice | null>(null)
  useEffect(() => {
    let active = true
    createClient().auth.getSession().then(async ({ data: { session } }) => {
      if (!session) return
      const key = `${studioSlug}:${session.access_token}`
      if (!cache.has(key)) cache.set(key, fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/public/${studioSlug}/pass-templates`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }).then(r => (r.ok ? r.json() : [])).catch(() => []))
      const row = (await cache.get(key)!).find(p => p.id === passId)
      if (active && row) setMine(row)
    })
    return () => { active = false }
  }, [studioSlug, passId])
  return <PriceTag value={mine ?? { price }} currency={currency} />
}
