import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { date } from '@/lib/format'
import { Stars } from '@/components/price'
import { Go } from '@/components/admin/ui'
import { reviewStatus } from '../../actions'
export const metadata: Metadata = { title: 'Reviews' }
export default async function Page() {
  await requireAdmin()
  const rows = await sql<{ id: number; name: string; rating: number; body: string; status: string; created_at: string; product: string; order_id: number; number: string }[]>`select r.*, p.name as product, o.id as order_id, o.number from reviews r join products p on p.id = r.product_id join order_items i on i.id = r.order_item_id join orders o on o.id = i.order_id order by (r.status = 'pending') desc, r.created_at desc limit 200`
  return (
    <div className="max-w-3xl">
      <h1 className="display-3">Reviews</h1><p className="mt-2 text-cocoa">Only customers with a delivered order can write one. Nothing is public until you approve it. Hide spam or private details, not honest criticism.</p>
      <ul className="mt-6 border-t border-espresso/20">{rows.map((r) => <li key={r.id} className="border-b border-espresso/15 py-6"><div className="flex flex-wrap items-center gap-x-3"><Stars value={r.rating} /><span className="font-medium">{r.product}</span></div>{r.body && <p className="mt-2">{r.body}</p>}<p className="mt-2 text-sm text-cocoa">{r.name}, {date(r.created_at)}, order <Link href={`/admin/orders/${r.order_id}`} className="underline underline-offset-4">{r.number}</Link>. {r.status === 'pending' ? 'Waiting for you' : r.status === 'approved' ? 'Public' : 'Hidden'}.</p><div className="mt-3 flex gap-2">{r.status !== 'approved' && <Go action={reviewStatus} values={{ id: r.id, status: 'approved' }} label="Approve" tone="btn" />}{r.status !== 'rejected' && <Go action={reviewStatus} values={{ id: r.id, status: 'rejected' }} label="Hide" />}</div></li>)}</ul>
      {!rows.length && <p className="py-14 text-center text-cocoa">No reviews yet.</p>}
    </div>
  )
}
