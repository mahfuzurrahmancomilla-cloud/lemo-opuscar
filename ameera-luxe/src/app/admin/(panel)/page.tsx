import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { getSettings, payMethods } from '@/lib/settings'
import { taka } from '@/lib/format'
import { SalesChart, type Day } from '@/components/admin/chart'
import { Go } from '@/components/admin/ui'
import { tickChecklist } from '../actions'

const RANGES = { 7: '7 days', 30: '30 days', 90: '90 days', 365: '12 months' } as const
export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin()
  const q = Number((await searchParams).days), days = q in RANGES ? (q as keyof typeof RANGES) : 30
  const s = await getSettings()
  // A sale is an order the shop has confirmed and not cancelled or taken back. Delivery charges are not counted.
  const sale = sql`o.status in ('confirmed','packed','shipped','delivered') and (o.created_at at time zone 'Asia/Dhaka')::date > (now() at time zone 'Asia/Dhaka')::date - ${days}::int`
  const unit = days === 365 ? 'month' : days === 90 ? 'week' : 'day'
  const [chart, [sum], [state], top, cats, low, [cat]] = await Promise.all([
    sql<Day[]>`with g as (select generate_series(date_trunc(${unit}, ((now() at time zone 'Asia/Dhaka')::date - ${days - 1}::int)::timestamp), (now() at time zone 'Asia/Dhaka')::date::timestamp, ${'1 ' + unit}::interval) as d),
      x as (select date_trunc(${unit}, o.created_at at time zone 'Asia/Dhaka') as d, count(*)::int as n, sum(o.subtotal - o.discount)::int as v from orders o where ${sale} group by 1)
      select to_char(g.d, ${unit === 'month' ? 'Mon YYYY' : 'FMDD Mon'}) as label, coalesce(x.n, 0) as orders, coalesce(x.v, 0) as sales from g left join x using (d) order by g.d`,
    sql<{ n: number; v: number; items: number; cash: number }[]>`select count(*)::int as n, coalesce(sum(o.subtotal - o.discount), 0)::int as v, coalesce(sum((select sum(qty) from order_items i where i.order_id = o.id)), 0)::int as items, coalesce(sum(o.total) filter (where o.payment_status = 'paid'), 0)::int as cash from orders o where ${sale}`,
    sql<{ pending: number; verify: number; ship: number; reviews: number }[]>`select count(*) filter (where status = 'pending')::int as pending, count(*) filter (where payment_status = 'awaiting_verification' and status not in ('cancelled','returned'))::int as verify, count(*) filter (where status in ('confirmed','packed'))::int as ship, (select count(*)::int from reviews where status = 'pending') as reviews from orders`,
    sql<{ name: string; id: number | null; qty: number; v: number }[]>`select i.name, i.product_id as id, sum(i.qty)::int as qty, sum(i.qty * i.price)::int as v from order_items i join orders o on o.id = i.order_id where ${sale} group by 1, 2 order by v desc limit 6`,
    sql<{ name: string; qty: number; v: number }[]>`select coalesce(c.name, 'Deleted products') as name, sum(i.qty)::int as qty, sum(i.qty * i.price)::int as v from order_items i join orders o on o.id = i.order_id left join products p on p.id = i.product_id left join categories c on c.id = p.category_id where ${sale} group by 1 order by v desc`,
    sql<{ id: number; name: string; opt: string; stock: number }[]>`select p.id, p.name, concat_ws(', ', v.color, v.size) as opt, v.stock from variants v join products p on p.id = v.product_id where p.status = 'active' and v.active and v.stock <= 2 order by v.stock, p.name limit 8`,
    sql<{ unpriced: number; fragrance: number }[]>`select (select count(*)::int from products where status = 'active' and price is null) as unpriced, (select count(*)::int from products p join categories c on c.id = p.category_id where c.slug = 'attar-perfumes' and p.status = 'active') as fragrance`,
  ])
  const online = payMethods(s).some((m) => m.id === 'bkash' || m.id === 'sslcommerz')
  const todo = [
    !s.delivery.confirmed && { t: 'Check your delivery charges', x: `The shop is using starter amounts: ${taka(s.delivery.inside_dhaka)} inside Dhaka and ${taka(s.delivery.outside_dhaka)} outside.`, href: '/admin/settings#delivery', go: 'Set charges' },
    !s.checklist.policies && { t: 'Read and approve your policies', x: 'Returns, delivery, privacy and terms were drafted for you. Customers will hold you to them.', href: '/admin/pages', go: 'Open pages', tick: 'policies' },
    !s.checklist.rights && { t: 'Confirm you may use every product photo', x: 'Several three piece photos look like brand campaign pictures. Replace any you do not have permission for.', href: '/admin/products?category=ladies-three-piece', go: 'See photos', tick: 'rights' },
    cat.unpriced > 0 && { t: `Add prices to ${cat.unpriced} products`, x: 'Without a price, customers can only ask on WhatsApp.', href: '/admin/products?show=unpriced', go: 'Add prices' },
    !cat.fragrance && { t: 'Add your first attar or perfume', x: 'The fragrance page has no products yet.', href: '/admin/products/new', go: 'Add product' },
    !online && { t: 'Connect online payment', x: 'Customers can pay cash on delivery. Card and automatic bKash need a merchant account.', href: '/admin/settings#payments', go: 'See how' },
  ].filter((x) => !!x)
  const waiting = [[state.pending, 'to confirm', '/admin/orders?status=pending'], [state.verify, 'payments to check', '/admin/orders?status=verify'], [state.ship, 'to send', '/admin/orders?status=ship'], [state.reviews, 'reviews to read', '/admin/reviews']] as const
  return (
    <>
      <h1 className="display-3">Overview</h1>
      <ul className="mt-6 grid grid-cols-2 border-y border-espresso/20 md:grid-cols-4">{waiting.map(([n, t, h]) => <li key={t}><Link href={h} className="block py-5 hover:underline hover:underline-offset-4"><span className="block text-3xl font-medium tabular-nums">{n}</span><span className="text-cocoa">{t}</span></Link></li>)}</ul>

      <section className="mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-4"><h2 className="display-3">Sales</h2><nav aria-label="Period" className="flex gap-4 text-sm">{Object.entries(RANGES).map(([d, l]) => <Link key={d} href={`/admin?days=${d}`} scroll={false} aria-current={Number(d) === days ? 'true' : undefined} className={`min-h-11 content-center ${Number(d) === days ? 'font-medium underline underline-offset-8' : 'text-cocoa hover:text-espresso'}`}>{l}</Link>)}</nav></div>
        <p className="mt-1 text-sm text-cocoa">Confirmed orders, after discounts and before delivery charges.</p>
        <dl className="mt-6 flex flex-wrap gap-x-12 gap-y-4 *:flex *:flex-col-reverse"><div><dt className="text-sm text-cocoa">Sales</dt><dd className="text-2xl font-medium" data-sales>{taka(sum.v)}</dd></div><div><dt className="text-sm text-cocoa">Orders</dt><dd className="text-2xl font-medium">{sum.n}</dd></div><div><dt className="text-sm text-cocoa">Items</dt><dd className="text-2xl font-medium">{sum.items}</dd></div><div><dt className="text-sm text-cocoa">Average order</dt><dd className="text-2xl font-medium">{sum.n ? taka(Math.round(sum.v / sum.n)) : 'None yet'}</dd></div><div><dt className="text-sm text-cocoa">Money received</dt><dd className="text-2xl font-medium">{taka(sum.cash)}</dd></div></dl>
        {sum.n ? <div className="mt-6"><SalesChart days={[...chart]} /></div> : <p className="mt-8 border-l-2 border-gold pl-4">No confirmed orders in this period. Confirm an order and it will be counted here.</p>}
        {sum.n > 0 && <div className="mt-8 grid gap-10 md:grid-cols-2">{([['Top products', top], ['By category', cats]] as const).map(([h, rows]) => <div key={h}><h3 className="font-medium">{h}</h3><table className="mt-2 w-full text-[0.9375rem]"><tbody>{rows.map((r) => <tr key={r.name} className="border-t border-espresso/10"><td className="py-2 pr-3">{r.name}</td><td className="text-right text-cocoa tabular-nums">{r.qty} sold</td><td className="pl-4 text-right tabular-nums">{taka(r.v)}</td></tr>)}</tbody></table></div>)}</div>}
        <a href="/admin/export/orders" className="mt-6 inline-block text-sm underline underline-offset-4">Download all orders (CSV)</a>
      </section>

      {low.length > 0 && <section className="mt-12"><h2 className="display-3">Running low</h2><ul className="mt-3 max-w-2xl">{low.map((l, i) => <li key={i} className="flex justify-between gap-4 border-t border-espresso/10 py-2"><Link href={`/admin/products/${l.id}`} className="hover:underline hover:underline-offset-4">{l.name}{l.opt && `, ${l.opt}`}</Link><span className={l.stock ? '' : 'text-error'}>{l.stock ? `${l.stock} left` : 'Sold out'}</span></li>)}</ul></section>}

      {todo.length > 0 && <section className="mt-12"><h2 className="display-3">Before you open</h2><ul className="mt-3">{todo.map((t) => <li key={t.t} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-espresso/15 py-4"><div className="max-w-xl"><h3 className="font-medium">{t.t}</h3><p className="text-cocoa">{t.x}</p></div><span className="flex items-center gap-4"><Link href={t.href} className="min-h-11 content-center underline underline-offset-4">{t.go}</Link>{'tick' in t && t.tick && <Go action={tickChecklist} values={{ item: t.tick }} label="Mark as done" />}</span></li>)}</ul></section>}
    </>
  )
}
