import type { Metadata } from 'next'
import Link from 'next/link'
import { currentUser } from '@/lib/auth'
import { sql } from '@/lib/db'
import { date, ORDER_STATUS, taka } from '@/lib/format'
import { LoginForm, RegisterForm } from '@/components/account-forms'
import { logout } from '../actions'
export const metadata: Metadata = { title: 'Your account', robots: { index: false } }
export default async function Account() {
  const u = await currentUser()
  if (!u) return (
    <div className="wrap max-w-5xl pt-10 pb-28 md:pt-20"><h1 className="display-2 mb-10">Your account</h1><div className="grid gap-16 md:grid-cols-2"><section><h2 className="display-3 mb-6">Sign in</h2><LoginForm /><p className="mt-4 text-sm text-cocoa">Forgotten your password? Message us on WhatsApp from your registered number.</p></section><section><h2 className="display-3 mb-2">Create an account</h2><p className="mb-6 text-cocoa">Keep your wishlist and see your orders on any device.</p><RegisterForm /></section></div></div>
  )
  const orders = await sql<{ number: string; token: string; total: number; status: string; created_at: string; n: number }[]>`select number, token, total, status, created_at, (select sum(qty)::int from order_items where order_id = o.id) as n from orders o where user_id = ${u.id} order by id desc limit 50`
  return (
    <div className="wrap max-w-5xl pt-10 pb-28 md:pt-20">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4"><div><h1 className="display-2">Hello, {u.name.split(/\s+/)[0]}</h1><p className="mt-2 text-cocoa">{u.phone}</p></div><form action={logout}><button className="min-h-11"><span className="link">Sign out</span></button></form></div>
      {u.role === 'admin' && <p className="mb-8"><Link href="/admin" className="btn">Open shop admin</Link></p>}
      <h2 className="display-3 mb-4">Your orders</h2>
      {orders.length ? <ul className="border-t border-espresso/20">{orders.map((o) => <li key={o.number}><Link href={`/order/${o.token}`} className="grid grid-cols-2 gap-x-4 border-b border-espresso/20 py-5 hover:bg-beige/40 md:grid-cols-4"><span className="font-medium">{o.number}</span><span className="text-right md:text-left">{date(o.created_at)}</span><span className="text-cocoa">{ORDER_STATUS[o.status]}</span><span className="text-right tabular-nums">{o.n} {o.n === 1 ? 'item' : 'items'}, {taka(o.total)}</span></Link></li>)}</ul> : <p className="text-cocoa">You have not ordered while signed in yet. Orders placed as a guest are on the <Link href="/track" className="underline underline-offset-4">tracking page</Link>.</p>}
    </div>
  )
}
