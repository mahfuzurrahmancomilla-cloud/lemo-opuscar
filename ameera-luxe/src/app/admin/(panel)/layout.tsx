import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { logout } from '@/app/(store)/actions'
import { Emblem } from '@/components/emblem'
import { AdminNav } from '@/components/admin/ui'
export const metadata: Metadata = { title: { default: 'Admin', template: '%s | Admin' }, robots: { index: false } }
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireAdmin()
  const [n] = await sql<{ orders: number; reviews: number }[]>`select (select count(*)::int from orders where status = 'pending') as orders, (select count(*)::int from reviews where status = 'pending') as reviews`
  return (
    <>
      <header className="no-print border-b border-espresso/15"><div className="wrap flex min-h-16 items-center justify-between gap-4"><Link href="/admin" className="flex items-center gap-3 font-medium"><Emblem className="h-8 w-auto" />Ameera Luxe admin</Link><div className="flex items-center gap-5 text-sm"><span className="text-cocoa max-md:hidden">{u.name}</span><a href="/" target="_blank" className="min-h-11 content-center underline underline-offset-4">View shop</a><form action={logout}><button className="min-h-11 underline underline-offset-4">Sign out</button></form></div></div></header>
      <div className="wrap grid gap-x-12 gap-y-6 py-5 lg:grid-cols-[13rem_1fr] lg:py-10"><div className="no-print min-w-0"><AdminNav badges={{ orders: n.orders, reviews: n.reviews }} /></div><main className="min-w-0 pb-16">{children}</main></div>
    </>
  )
}
