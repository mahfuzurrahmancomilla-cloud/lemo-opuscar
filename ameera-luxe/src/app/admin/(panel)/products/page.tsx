import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { AForm } from '@/components/admin/ui'
import { quickProduct } from '../../actions'
export const metadata: Metadata = { title: 'Products' }
type Row = { id: number; name: string; category: string; price: number | null; status: string; image: string | null; stock: number | null; untracked: boolean; options: number; own: boolean }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin()
  const { q = '', category = '', show = '' } = await searchParams
  const cats = await sql<{ slug: string; name: string }[]>`select slug, name from categories order by sort, id`
  const rows = await sql<Row[]>`select p.id, p.name, c.name as category, p.price, p.status, (select url from product_images i where i.product_id = p.id order by sort limit 1) as image,
      (select sum(stock)::int from variants v where v.product_id = p.id and v.active) as stock, (select bool_or(stock is null) from variants v where v.product_id = p.id and v.active) as untracked, (select count(*)::int from variants v where v.product_id = p.id and v.active) as options, exists (select 1 from variants v where v.product_id = p.id and v.active and v.price is not null) as own
    from products p join categories c on c.id = p.category_id
    where ${category ? sql`c.slug = ${category}` : sql`true`} and ${q.trim() ? sql`p.name ilike ${'%' + q.trim() + '%'}` : sql`true`}
      and ${show === 'unpriced' ? sql`p.price is null and p.status = 'active'` : ['draft', 'active', 'archived'].includes(show) ? sql`p.status = ${show}` : sql`true`}
    order by p.created_at desc, p.id`
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="display-3">Products</h1><Link href="/admin/products/new" className="btn">Add product</Link></div>
      <form className="mt-6 grid gap-2 sm:grid-cols-[1fr_12rem_12rem_auto]"><input name="q" defaultValue={q} aria-label="Find a product" placeholder="Find by name" className="field" /><select name="category" defaultValue={category} aria-label="Category" className="field"><option value="">All categories</option>{cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select><select name="show" defaultValue={show} aria-label="Visibility" className="field"><option value="">Any status</option><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option><option value="unpriced">Without a price</option></select><button className="min-h-12 border border-espresso/30 px-5 text-sm font-medium hover:border-espresso">Show</button></form>
      <p className="mt-5 text-sm text-cocoa">{rows.length} {rows.length === 1 ? 'product' : 'products'}. Change a price or status here, or open a product to edit everything.</p>
      <ul className="mt-2 border-t border-espresso/20">{rows.map((p) => (
        <li key={p.id} className="grid grid-cols-[4rem_1fr] items-center gap-x-4 gap-y-3 border-b border-espresso/10 py-3 xl:grid-cols-[4rem_1fr_auto]">
          <Link href={`/admin/products/${p.id}`} tabIndex={-1} aria-hidden className="relative aspect-[4/5] bg-beige/60">{p.image && <Image src={p.image} alt="" fill sizes="64px" className="object-cover mix-blend-multiply" />}</Link>
          <div><Link href={`/admin/products/${p.id}`} className="font-medium hover:underline hover:underline-offset-4">{p.name}</Link><p className="text-sm text-cocoa">{p.category}, {p.options} {p.options === 1 ? 'option' : 'options'}, {p.untracked ? 'stock not counted' : `${p.stock ?? 0} in stock`}{p.own && '. Some options have their own price'}</p></div>
          <AForm action={quickProduct} small tone="line" className="flex flex-wrap items-center gap-2 max-xl:col-start-2"><input type="hidden" name="id" value={p.id} /><label className="flex items-center gap-1.5"><span aria-hidden>৳</span><input name="price" inputMode="numeric" defaultValue={p.price ?? ''} placeholder="No price" aria-label={`Price of ${p.name}`} className="field min-h-11 w-28 py-1" /></label><select name="status" defaultValue={p.status} aria-label={`Status of ${p.name}`} className="field min-h-11 w-28 py-1"><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select></AForm>
        </li>))}</ul>
      {!rows.length && <p className="py-14 text-center text-cocoa">No product matches. <Link href="/admin/products" className="underline underline-offset-4">Show all</Link></p>}
    </>
  )
}
