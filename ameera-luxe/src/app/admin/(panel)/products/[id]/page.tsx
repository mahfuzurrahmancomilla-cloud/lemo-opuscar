import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { ProductEditor, type EditProduct } from '@/components/admin/product-editor'
export const metadata: Metadata = { title: 'Edit product' }
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  let p: EditProduct | null = null
  if (id !== 'new') {
    if (!/^\d{1,9}$/.test(id)) notFound()
    ;[p] = await sql<EditProduct[]>`select p.*, 
      coalesce((select json_agg(json_build_object('url', url, 'color', color, 'alt', alt, 'width', width, 'height', height, 'cutout', cutout) order by sort) from product_images i where i.product_id = p.id), '[]') as images,
      coalesce((select json_agg(json_build_object('id', id, 'color', color, 'color_hex', color_hex, 'color_family', color_family, 'size', size, 'stock', stock, 'price', price, 'active', active) order by sort, id) from variants v where v.product_id = p.id and coalesce(v.color, '') !~ '\\(removed [0-9]+\\)$'), '[]') as variants
      from products p where p.id = ${id}`
    if (!p) notFound()
  }
  const [cats, types, [v]] = await Promise.all([sql<{ id: number; name: string }[]>`select id, name from categories order by sort, id`, sql<{ type: string }[]>`select distinct type from products where type <> '' order by 1`, sql<{ v: string }[]>`select coalesce(updated_at::text, '') as v from products where id = ${p?.id ?? 0}`])
  return <><Link href="/admin/products" className="text-sm text-cocoa underline underline-offset-4">All products</Link><h1 className="display-3 mt-2 mb-8">{p ? p.name : 'New product'}</h1><ProductEditor key={v?.v ?? 'new'} product={p && JSON.parse(JSON.stringify(p))} categories={[...cats]} types={types.map((t) => t.type)} /></>
}
