import { getProduct } from '@/lib/catalog'
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const p = await getProduct((await params).slug)
  return p ? Response.json(p) : Response.json({ error: 'Not found' }, { status: 404 })
}
