import { listProducts } from '@/lib/catalog'
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q')?.slice(0, 80) ?? ''
  return Response.json(q.trim().length < 2 ? { items: [], total: 0 } : await listProducts({ q }, 6))
}
