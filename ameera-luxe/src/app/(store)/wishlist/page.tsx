import type { Metadata } from 'next'
import { getSettings } from '@/lib/settings'
import { Wishlist } from '@/components/wishlist'
export const metadata: Metadata = { title: 'Wishlist', robots: { index: false } }
export default async function Page() { return <div className="wrap min-h-[60svh] pt-10 pb-28 md:pt-16"><h1 className="display-2 mb-10">Your wishlist</h1><Wishlist phone={(await getSettings()).store.whatsapp} /></div> }
