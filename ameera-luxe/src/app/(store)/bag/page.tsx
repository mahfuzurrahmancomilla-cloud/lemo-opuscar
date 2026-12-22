import type { Metadata } from 'next'
import { getSettings } from '@/lib/settings'
import { BagPage } from '@/components/bag-page'
export const metadata: Metadata = { title: 'Your bag', robots: { index: false } }
export default async function Page() { return <BagPage phone={(await getSettings()).store.whatsapp} /> }
