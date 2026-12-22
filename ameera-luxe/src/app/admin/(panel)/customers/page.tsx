import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Go } from '@/components/admin/ui'
import { resetPassword } from '../../actions'
import { sql } from '@/lib/db'
import { date, normalisePhone, taka } from '@/lib/format'
export const metadata: Metadata = { title: 'Customers' }
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin()
  const q = ((await searchParams).q ?? '').trim(), ph = normalisePhone(q)
  // Guests and account holders are one list, matched by phone number.
  const [rows, [subs]] = await Promise.all([
    sql<{ phone: string; name: string; district: string | null; orders: number; spent: number; last: string | null; account: boolean }[]>`
      with o as (select phone, (array_agg(name order by created_at desc))[1] as name, (array_agg(district order by created_at desc))[1] as district, count(*)::int as orders, coalesce(sum(total) filter (where status = 'delivered'), 0)::int as spent, max(created_at) as last from orders group by phone)
      select coalesce(o.phone, u.phone) as phone, coalesce(o.name, u.name) as name, o.district, coalesce(o.orders, 0) as orders, coalesce(o.spent, 0) as spent, o.last, u.id is not null as account
      from o full join (select * from users where role = 'customer') u on u.phone = o.phone
      where ${q ? sql`(coalesce(o.name, u.name) ilike ${'%' + q + '%'} ${ph.length > 3 ? sql`or coalesce(o.phone, u.phone) like ${'%' + ph + '%'}` : sql``})` : sql`true`} order by o.last desc nulls last, u.id desc limit 200`,
    sql<{ n: number }[]>`select count(*)::int as n from subscribers`,
  ])
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="display-3">Customers</h1><form className="flex gap-2"><input name="q" defaultValue={q} aria-label="Find a customer" placeholder="Name or phone" className="field w-56" /><button className="min-h-12 border border-espresso/30 px-4 text-sm font-medium hover:border-espresso">Find</button></form></div>
      <ul className="mt-6 border-t border-espresso/20">{rows.map((c) => <li key={c.phone} className="border-b border-espresso/10"><Link href={`/admin/orders?q=${c.phone}`} className="grid grid-cols-[1fr_auto] items-center gap-4 py-4 hover:bg-beige/40"><span><span className="block font-medium">{c.name}</span><span className="text-sm text-cocoa">{[c.phone, c.district, c.account ? 'has an account' : 'guest'].filter(Boolean).join(', ')}</span></span><span className="text-right"><span className="block">{c.orders} {c.orders === 1 ? 'order' : 'orders'}</span><span className="text-sm text-cocoa">{taka(c.spent)} delivered{c.last && `, last ${date(c.last)}`}</span></span></Link>{c.account && <details className="pb-3"><summary className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Forgotten password</summary><p className="mb-3 max-w-xl text-sm text-cocoa">Only do this if they wrote to you from {c.phone}. Send them the new password on that number.</p><Go action={resetPassword} values={{ phone: c.phone }} label="Make a new password" show /></details>}</li>)}</ul>
      {!rows.length && <p className="py-14 text-center text-cocoa">{q ? 'Nobody matches that.' : 'Customers appear here after their first order or when they create an account.'}</p>}
      <section className="mt-12"><h2 className="text-lg font-medium">Newsletter list</h2><p className="mt-1">{subs.n} {subs.n === 1 ? 'person has' : 'people have'} signed up. {subs.n > 0 && <a href="/admin/export/subscribers" className="underline underline-offset-4">Download the list (CSV)</a>}</p></section>
    </>
  )
}
