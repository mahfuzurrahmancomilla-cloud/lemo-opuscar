import type { Metadata } from 'next'
import { currentUser } from '@/lib/auth'
import { sql } from '@/lib/db'
import { getSettings, payMethods } from '@/lib/settings'
import { Checkout } from '@/components/checkout'
export const metadata: Metadata = { title: 'Checkout', robots: { index: false } }
export default async function Page() {
  const [s, u] = await Promise.all([getSettings(), currentUser()])
  const [last] = u ? await sql<{ district: string; area: string; address: string }[]>`select district, area, address from orders where user_id = ${u.id} order by id desc limit 1` : []
  return <Checkout methods={payMethods(s)} phone={s.store.whatsapp} delivery={s.delivery} initial={{ name: u?.name ?? '', phone: u?.phone ?? '', district: last?.district ?? '', area: last?.area ?? '', address: last?.address ?? '' }} />
}
