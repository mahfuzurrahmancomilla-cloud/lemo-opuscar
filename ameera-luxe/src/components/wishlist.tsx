'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { Card } from '@/lib/catalog'
import { useStore } from '@/lib/bag'
import { ProductGrid } from './product-card'
export function Wishlist({ phone }: { phone: string }) {
  const { wish } = useStore()
  const [items, setItems] = useState<Card[] | null>(null)
  const key = wish.join(',')
  useEffect(() => { if (!key) { setItems([]); return } fetch(`/api/cards?ids=${key}`).then((r) => r.json()).then(setItems).catch(() => setItems([])) }, [key])
  if (!items) return <p className="text-cocoa">Loading…</p>
  return items.length ? <ProductGrid items={items} phone={phone} /> : <div><p className="max-w-md text-lg">Nothing saved yet. Tap the heart on any piece to keep it here.</p><Link href="/shop" className="btn mt-7">Look around</Link></div>
}
