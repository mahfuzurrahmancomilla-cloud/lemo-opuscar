import { listProducts } from '@/lib/catalog'
import { sql } from '@/lib/db'
/** Product cards for a wishlist (?ids=) or recently viewed list (?slugs=), in the order asked for. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  let ids = (q.get('ids') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 60)
  const slugs = (q.get('slugs') ?? '').split(',').filter(Boolean).slice(0, 12)
  if (slugs.length) { const r = await sql<{ id: number; slug: string }[]>`select id, slug from products where slug in ${sql(slugs)}`; ids = slugs.map((s) => r.find((x) => x.slug === s)?.id).filter((x): x is number => !!x) }
  if (!ids.length) return Response.json([])
  const { items } = await listProducts({ ids }, 60)
  return Response.json(ids.map((id) => items.find((i) => i.id === id)).filter(Boolean))
}
