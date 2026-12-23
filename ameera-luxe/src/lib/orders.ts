import 'server-only'
import { randomBytes, randomInt } from 'node:crypto'
import { z } from 'zod'
import { sql } from './db'
import { getSettings, payMethods, type Settings } from './settings'
import { DISTRICTS, zoneOf } from './districts'
import { freeEverywhere, isPhone, normalisePhone } from './format'

export const cartSchema = z.array(z.object({ variantId: z.number().int().positive(), qty: z.number().int().min(1).max(20) })).max(50)
export type CartInput = z.infer<typeof cartSchema>

export type QuoteLine = { variantId: number; productId: number; slug: string; name: string; category: string; color: string | null; size: string | null; image: string | null; price: number; was: number | null; qty: number; max: number | null; problem: string | null }
export type Quote = { lines: QuoteLine[]; missing: number[]; subtotal: number; discount: number; delivery: number | null; total: number; coupon: { code: string; ok: boolean; message: string } | null; freeOver: number | null }

type Tx = typeof sql
type Row = Omit<QuoteLine, 'qty' | 'max' | 'problem' | 'price'> & { price: number | null; stock: number | null }

async function loadLines(tx: Tx, cart: CartInput, lock = false) {
  const merged = new Map<number, number>()
  for (const l of cart) merged.set(l.variantId, Math.min(20, (merged.get(l.variantId) ?? 0) + l.qty))
  const ids = [...merged.keys()]
  if (!ids.length) return { lines: [] as QuoteLine[], missing: [] as number[] }
  if (lock) await tx`select id from variants where id in ${tx(ids)} order by id for update`
  const rows = await tx<Row[]>`select v.id as "variantId", p.id as "productId", p.slug, p.name, c.name as category, v.color, v.size, v.stock, vp.price, vp.was_price as was,
      coalesce((select url from product_images i where i.product_id = p.id and i.color = v.color order by i.sort limit 1),
               (select url from product_images i where i.product_id = p.id order by i.sort limit 1)) as image
    from variants v join products p on p.id = v.product_id and p.status = 'active' join categories c on c.id = p.category_id join variant_prices vp on vp.variant_id = v.id
    where v.active and v.id in ${tx(ids)}`
  const found = new Map(rows.map((r) => [r.variantId, r]))
  const lines: QuoteLine[] = [], missing: number[] = []
  for (const [id, qty] of merged) {
    const r = found.get(id)
    if (!r || r.price == null) { missing.push(id); continue }
    const { stock, price, ...rest } = r
    const problem = stock === 0 ? 'Sold out' : stock != null && stock < qty ? `Only ${stock} left` : null
    lines.push({ ...rest, price, qty, max: stock, problem })
  }
  return { lines, missing }
}

type Coupon = { id: number; code: string; kind: 'percent' | 'fixed' | 'free_delivery'; value: number; min_subtotal: number; max_discount: number | null; usage_limit: number | null; used_count: number; live: boolean }

async function applyCoupon(tx: Tx, code: string, subtotal: number, lock = false) {
  const [c] = await tx<Coupon[]>`select *, (active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) as live from coupons where code = ${code.trim().toUpperCase()} ${lock ? tx`for update` : tx``}`
  const no = (message: string) => ({ ok: false as const, message, discount: 0, freeDelivery: false, code: code.trim().toUpperCase() })
  if (!c || !c.live) return no('This code is not valid.')
  if (c.usage_limit != null && c.used_count >= c.usage_limit) return no('This code has been fully used.')
  if (subtotal < c.min_subtotal) return no(`This code needs an order of ৳${c.min_subtotal.toLocaleString('en-IN')} or more.`)
  let d = c.kind === 'percent' ? Math.round((subtotal * c.value) / 100) : c.kind === 'fixed' ? c.value : 0
  if (c.max_discount != null) d = Math.min(d, c.max_discount)
  return { ok: true as const, id: c.id, message: c.kind === 'free_delivery' ? 'Free delivery applied.' : 'Discount applied.', discount: Math.min(d, subtotal), freeDelivery: c.kind === 'free_delivery', code: c.code }
}

function deliveryFor(s: Settings, district: string | undefined, afterDiscount: number, freeCoupon: boolean) {
  if (!district) return freeEverywhere(s.delivery) ? 0 : null
  if (freeCoupon || (s.delivery.free_over != null && afterDiscount >= s.delivery.free_over)) return 0
  return s.delivery[zoneOf(district)]
}

export async function quote(cart: CartInput, opts: { coupon?: string; district?: string } = {}): Promise<Quote> {
  const s = await getSettings()
  const { lines, missing } = await loadLines(sql, cart)
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0)
  const c = opts.coupon ? await applyCoupon(sql, opts.coupon, subtotal) : null
  const discount = c?.discount ?? 0
  const delivery = deliveryFor(s, opts.district, subtotal - discount, !!c?.freeDelivery)
  return { lines, missing, subtotal, discount, delivery, total: subtotal - discount + (delivery ?? 0), coupon: c && { code: c.code, ok: c.ok, message: c.message }, freeOver: s.delivery.free_over }
}

const text = (min: number, max: number, msg: string) => z.string().trim().min(min, msg).max(max, 'This is too long.')
export const checkoutSchema = z.object({
  items: cartSchema.min(1, 'Your bag is empty.'),
  name: text(2, 80, 'Enter the full name of the person receiving the parcel.'),
  phone: z.string().transform(normalisePhone).refine(isPhone, 'Enter an 11-digit mobile number, for example 01712345678.'),
  district: z.string().refine((d) => DISTRICTS.includes(d), 'Choose your district.'),
  area: text(2, 80, 'Enter your area or thana.'),
  address: text(6, 300, 'Enter the house, road and any landmark.'),
  notes: z.string().trim().max(500, 'This is too long.').default(''),
  method: z.enum(['cod', 'bkash', 'sslcommerz', 'bkash_manual', 'nagad_manual'], 'Choose how you would like to pay.'),
  trxId: z.string().trim().toUpperCase().max(40).optional(),
  coupon: z.string().trim().max(40).optional(),
  expectedTotal: z.number().int().nonnegative(),
  key: z.string().uuid(),
})
export type CheckoutInput = z.input<typeof checkoutSchema>

export class OrderError extends Error { constructor(message: string, public field?: string) { super(message) } }

export async function placeOrder(input: z.output<typeof checkoutSchema>, userId: number | null) {
  const s = await getSettings()
  if (!payMethods(s).some((m) => m.id === input.method)) throw new OrderError('That payment method is not available right now. Please choose another.', 'method')
  const manual = input.method.endsWith('_manual')
  if (manual && !/^[A-Z0-9]{6,20}$/.test(input.trxId ?? '')) throw new OrderError('Enter the transaction ID from your payment message.', 'trxId')

  return sql.begin(async (txn) => {
    const tx = txn as unknown as Tx
    const [dup] = await tx<{ id: number; number: string; token: string; total: number }[]>`select id, number, token, total from orders where idempotency_key = ${input.key}`
    if (dup) return dup

    const { lines, missing } = await loadLines(tx, input.items, true)
    if (missing.length || !lines.length) throw new OrderError('Something in your bag is no longer available. Please review your bag and try again.')
    const bad = lines.find((l) => l.problem)
    if (bad) throw new OrderError(`${bad.name}: ${bad.problem!.toLowerCase()}. Please update your bag.`)

    const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0)
    const c = input.coupon ? await applyCoupon(tx, input.coupon, subtotal, true) : null
    if (c && !c.ok) throw new OrderError(c.message, 'coupon')
    const discount = c?.discount ?? 0
    const delivery = deliveryFor(s, input.district, subtotal - discount, !!c?.freeDelivery)!
    const total = subtotal - discount + delivery
    if (total !== input.expectedTotal) throw new OrderError('A price or delivery charge changed while you were checking out. Please check the new total and confirm again.')

    const day = new Date(Date.now() + 6 * 36e5).toISOString().slice(2, 10).replaceAll('-', '')
    const number = `AL${day}-${randomInt(10000, 99999)}`
    const [order] = await tx<{ id: number; number: string; token: string; total: number }[]>`insert into orders ${tx({
      number, token: randomBytes(18).toString('base64url'), idempotency_key: input.key, user_id: userId,
      name: input.name, phone: input.phone, district: input.district, area: input.area, address: input.address, notes: input.notes, zone: zoneOf(input.district),
      subtotal, discount, delivery, total, coupon_code: c?.code ?? null, payment_method: input.method, payment_status: manual ? 'awaiting_verification' : 'unpaid',
    })} returning id, number, token, total`

    for (const l of lines) {
      const taken = l.max != null
      if (taken) await tx`update variants set stock = stock - ${l.qty} where id = ${l.variantId}`
      await tx`insert into order_items ${tx({ order_id: order.id, product_id: l.productId, variant_id: l.variantId, name: l.name, slug: l.slug, color: l.color, size: l.size, image: l.image, price: l.price, qty: l.qty, stock_taken: taken })}`
    }
    if (c?.ok) await tx`update coupons set used_count = used_count + 1 where id = ${c.id}`
    await tx`insert into order_events (order_id, status) values (${order.id}, 'pending')`
    if (manual) {
      const provider = input.method.replace('_manual', '')
      const [used] = await tx`select 1 from payments where provider = ${provider} and trx_id = ${input.trxId!}`
      if (used) throw new OrderError('This transaction ID was already used on another order.', 'trxId')
      await tx`insert into payments ${tx({ order_id: order.id, provider, trx_id: input.trxId!, amount: total, status: 'submitted' })}`
    }
    return order
  })
}

const CLOSED = ['cancelled', 'returned']
export async function setOrderStatus(orderId: number, status: string, note = '') {
  await sql.begin(async (tx) => {
    const [o] = await tx<{ status: string; coupon_code: string | null }[]>`select status, coupon_code from orders where id = ${orderId} for update`
    if (!o || o.status === status) return
    if (CLOSED.includes(o.status)) throw new OrderError('This order is closed. Create a new order instead of reopening it.')
    if (CLOSED.includes(status)) {
      await tx`update variants v set stock = v.stock + i.qty from (select variant_id, sum(qty)::int as qty from order_items where order_id = ${orderId} and stock_taken group by 1) i where v.id = i.variant_id and v.stock is not null`
      await tx`update order_items set stock_taken = false where order_id = ${orderId}`
      if (o.coupon_code && status === 'cancelled') await tx`update coupons set used_count = greatest(0, used_count - 1) where code = ${o.coupon_code}`
    }
    await tx`update orders set status = ${status} where id = ${orderId}`
    await tx`insert into order_events (order_id, status, note) values (${orderId}, ${status}, ${note})`
  })
}

export type Order = {
  id: number; number: string; token: string; user_id: number | null; name: string; phone: string; district: string; area: string; address: string; notes: string; zone: string
  subtotal: number; discount: number; delivery: number; total: number; coupon_code: string | null; payment_method: string; payment_status: string; status: string; created_at: string
  items: { id: number; product_id: number | null; name: string; slug: string; color: string | null; size: string | null; image: string | null; price: number; qty: number; review_status: string | null }[]
  events: { status: string; note: string; created_at: string }[]
  payments: { id: number; provider: string; trx_id: string | null; amount: number; status: string; created_at: string }[]
}
export async function findOrder(by: { token: string } | { id: number } | { number: string; phone: string }): Promise<Order | null> {
  const w = 'token' in by ? sql`o.token = ${by.token}` : 'id' in by ? sql`o.id = ${by.id}` : sql`o.number = ${by.number} and o.phone = ${by.phone}`
  const [o] = await sql<Order[]>`select o.*,
    (select json_agg(json_build_object('id', i.id, 'product_id', i.product_id, 'name', i.name, 'slug', i.slug, 'color', i.color, 'size', i.size, 'image', i.image, 'price', i.price, 'qty', i.qty,
       'review_status', (select status from reviews r where r.order_item_id = i.id)) order by i.id) from order_items i where i.order_id = o.id) as items,
    (select json_agg(json_build_object('status', e.status, 'note', e.note, 'created_at', e.created_at) order by e.id) from order_events e where e.order_id = o.id) as events,
    coalesce((select json_agg(json_build_object('id', p.id, 'provider', p.provider, 'trx_id', p.trx_id, 'amount', p.amount, 'status', p.status, 'created_at', p.created_at) order by p.id) from payments p where p.order_id = o.id), '[]') as payments
    from orders o where ${w}`
  return o ?? null
}
