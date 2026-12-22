import { z } from 'zod'
import { cartSchema, quote } from '@/lib/orders'
const body = z.object({ items: cartSchema, coupon: z.string().max(40).optional(), district: z.string().max(60).optional() })
export async function POST(req: Request) {
  const p = body.safeParse(await req.json().catch(() => null))
  if (!p.success) return Response.json({ error: 'Bad request' }, { status: 400 })
  return Response.json(await quote(p.data.items, p.data), { headers: { 'Cache-Control': 'no-store' } })
}
