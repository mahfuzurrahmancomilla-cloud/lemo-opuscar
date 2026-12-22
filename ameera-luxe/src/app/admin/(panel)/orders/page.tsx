import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { dateTime, normalisePhone, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, taka } from '@/lib/format'
export const metadata: Metadata = { title: 'Orders' }
const TABS: Record<string, string> = { '': 'All', pending: 'To confirm', verify: 'Payment to check', ship: 'To send', shipped: 'With courier', delivered: 'Delivered', closed: 'Cancelled or returned' }
type Row = { id: number; number: string; name: string; phone: string; district: string; total: number; status: string; payment_method: string; payment_status: string; created_at: string; items: number }
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  await requireAdmin()
  const { status = '', q = '', page = '1' } = await searchParams
  const n = Math.max(1, Number(page) || 1), size = 30
  const st = status === 'verify' ? sql`payment_status = 'awaiting_verification' and status not in ('cancelled','returned')` : status === 'ship' ? sql`status in ('confirmed','packed')` : status === 'closed' ? sql`status in ('cancelled','returned')` : status in ORDER_STATUS ? sql`status = ${status}` : sql`true`
  const phone = normalisePhone(q), find = q.trim() ? sql`(number ilike ${'%' + q.trim() + '%'} or name ilike ${'%' + q.trim() + '%'} ${phone.length > 3 ? sql`or phone like ${'%' + phone + '%'}` : sql``})` : sql`true`
  const [rows, [{ total }]] = await Promise.all([
    sql<Row[]>`select o.*, (select sum(qty)::int from order_items i where i.order_id = o.id) as items from orders o where ${st} and ${find} order by created_at desc limit ${size} offset ${(n - 1) * size}`,
    sql<{ total: number }[]>`select count(*)::int as total from orders where ${st} and ${find}`,
  ])
  const link = (p: number) => `/admin/orders?${new URLSearchParams({ ...(status && { status }), ...(q && { q }), page: String(p) })}`
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="display-3">Orders</h1><form className="flex gap-2"><input type="hidden" name="status" value={status} /><input name="q" defaultValue={q} aria-label="Find an order" placeholder="Number, name or phone" className="field w-60" /><button className="min-h-12 border border-espresso/30 px-4 text-sm font-medium hover:border-espresso">Find</button></form></div>
      <nav aria-label="Order status" className="no-bar mt-5 flex gap-5 overflow-x-auto border-b border-espresso/20 text-[0.9375rem]">{Object.entries(TABS).map(([k, l]) => <Link key={k} href={k ? `/admin/orders?status=${k}` : '/admin/orders'} aria-current={k === status ? 'page' : undefined} className={`-mb-px flex min-h-11 shrink-0 items-center border-b-2 ${k === status ? 'border-espresso font-medium' : 'border-transparent text-cocoa hover:text-espresso'}`}>{l}</Link>)}</nav>
      {rows.length ? <ul>{rows.map((o) => (
        <li key={o.id} className="border-b border-espresso/10"><Link href={`/admin/orders/${o.id}`} className="grid grid-cols-[1fr_auto] gap-x-5 gap-y-1 py-4 hover:bg-beige/40 md:grid-cols-[11rem_1fr_13rem_7rem] md:items-center">
          <span><span className="block font-medium">{o.number}</span><span className="text-sm text-cocoa">{dateTime(o.created_at)}</span></span>
          <span className="max-md:row-start-2"><span className="block">{o.name}, {o.district}</span><span className="text-sm text-cocoa">{o.phone}, {o.items} {o.items === 1 ? 'item' : 'items'}</span></span>
          <span className="max-md:row-start-2 max-md:text-right"><span className="block">{ORDER_STATUS[o.status]}</span><span className={`text-sm ${o.payment_status === 'awaiting_verification' ? 'text-error' : 'text-cocoa'}`}>{PAYMENT_METHOD[o.payment_method]}, {PAYMENT_STATUS[o.payment_status].toLowerCase()}</span></span>
          <span className="text-right font-medium tabular-nums max-md:row-start-1">{taka(o.total)}</span>
        </Link></li>))}</ul> : <p className="py-16 text-center text-cocoa">{q ? `No order matches “${q}”.` : status ? 'Nothing here right now.' : 'Your first order will appear here.'}</p>}
      {total > size && <nav aria-label="Pages" className="mt-6 flex items-center justify-between"><span>{n > 1 && <Link href={link(n - 1)} className="underline underline-offset-4">Newer</Link>}</span><span className="text-sm text-cocoa">Page {n} of {Math.ceil(total / size)}</span><span>{n * size < total && <Link href={link(n + 1)} className="underline underline-offset-4">Older</Link>}</span></nav>}
    </>
  )
}
