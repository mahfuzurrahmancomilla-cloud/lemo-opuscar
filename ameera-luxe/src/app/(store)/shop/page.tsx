import type { Metadata } from 'next'
import { Listing, type Query } from '@/components/listing'
type P = { searchParams: Promise<Query> }
export async function generateMetadata({ searchParams }: P): Promise<Metadata> {
  const q = (await searchParams).q
  return q ? { title: `Search: ${q}`, robots: { index: false } } : { title: 'New in: everything in the shop', description: 'Every bag, three piece, panjabi, shoe and accessory at Ameera Luxe, newest first.', alternates: { canonical: '/shop' } }
}
export default async function Shop({ searchParams }: P) { return <Listing query={await searchParams} /> }
