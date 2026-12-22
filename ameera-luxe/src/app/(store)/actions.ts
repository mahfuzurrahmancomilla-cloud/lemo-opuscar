'use server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { allow, clientIp, currentUser, endSession, hashPassword, startSession, verifyPassword } from '@/lib/auth'
import { sql } from '@/lib/db'
import { isPhone, normalisePhone } from '@/lib/format'
import { checkoutSchema, findOrder, OrderError, placeOrder, type CheckoutInput } from '@/lib/orders'
import { startPayment } from '@/lib/payments'

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> } | null
const busy = 'Too many attempts. Please wait a few minutes and try again.'

export async function syncWish(productId: number, on: boolean) {
  const u = await currentUser()
  if (!u || !Number.isInteger(productId)) return
  if (on) await sql`insert into wishlist_items (user_id, product_id) select ${u.id}, id from products where id = ${productId} on conflict do nothing`
  else await sql`delete from wishlist_items where user_id = ${u.id} and product_id = ${productId}`
}
export async function mergeWish(ids: number[]): Promise<number[]> {
  const u = await currentUser()
  if (!u) return []
  const list = z.array(z.number().int()).max(200).catch([]).parse(ids)
  if (list.length) await sql`insert into wishlist_items (user_id, product_id) select ${u.id}, id from products where id in ${sql(list)} on conflict do nothing`
  return (await sql<{ product_id: number }[]>`select product_id from wishlist_items where user_id = ${u.id}`).map((r) => r.product_id)
}

export async function subscribe(_: FormState, form: FormData): Promise<FormState> {
  const email = z.email().max(200).safeParse(String(form.get('email') ?? '').trim().toLowerCase())
  if (!email.success) return { error: 'Enter an email address like name@example.com.' }
  if (form.get('website')) return { ok: 'Thank you. You are on the list.' }
  if (!(await allow(`news:${await clientIp()}`, 5, 3600))) return { error: busy }
  await sql`insert into subscribers (email) values (${email.data}) on conflict do nothing`
  return { ok: 'Thank you. You are on the list.' }
}

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const d = { name: String(form.get('name') ?? '').trim(), phone: normalisePhone(String(form.get('phone') ?? '')), password: String(form.get('password') ?? '') }
  const fields: Record<string, string> = {}
  if (d.name.length < 2 || d.name.length > 80) fields.name = 'Enter your full name.'
  if (!isPhone(d.phone)) fields.phone = 'Enter an 11-digit mobile number, for example 01712345678.'
  if (d.password.length < 8 || d.password.length > 200) fields.password = 'Use at least 8 characters.'
  if (Object.keys(fields).length) return { fields }
  if (!(await allow(`reg:${await clientIp()}`, 8, 3600))) return { error: busy }
  const [u] = await sql<{ id: number }[]>`insert into users (name, phone, password_hash) values (${d.name}, ${d.phone}, ${await hashPassword(d.password)}) on conflict (phone) do nothing returning id`
  if (!u) return { fields: { phone: 'This number already has an account. Please sign in instead.' } }
  await startSession(u.id, 'customer')
  redirect('/account')
}
const DUMMY = '00000000000000000000000000000000:' + '00'.repeat(64)
export async function login(_: FormState, form: FormData): Promise<FormState> {
  const phone = normalisePhone(String(form.get('phone') ?? ''))
  const admin = form.get('admin') === '1'
  if (!(await allow(`login:${await clientIp()}`, 20, 900)) || !(await allow(`login:${phone}`, 8, 900))) return { error: busy }
  const [u] = await sql<{ id: number; role: 'customer' | 'admin'; password_hash: string }[]>`select id, role, password_hash from users where phone = ${phone}`
  const good = await verifyPassword(String(form.get('password') ?? '').slice(0, 200), u?.password_hash ?? DUMMY)
  if (!u || !good || (admin && u.role !== 'admin')) return { error: 'That phone number and password do not match.' }
  await startSession(u.id, u.role)
  redirect(admin ? '/admin' : '/account')
}
export async function logout() { await endSession(); redirect('/') }

export type CheckoutResult = { url?: string; error?: string; fields?: Record<string, string>; stale?: boolean }
export async function checkout(input: CheckoutInput): Promise<CheckoutResult> {
  const p = checkoutSchema.safeParse(input)
  if (!p.success) {
    const fields: Record<string, string> = {}
    for (const i of p.error.issues) fields[String(i.path[0])] ??= i.message
    return { fields, error: fields.items ?? (Object.keys(fields).some((f) => !['name', 'phone', 'district', 'area', 'address', 'notes', 'method', 'trxId', 'coupon'].includes(f)) ? 'Something in your bag needs attention. Please review it and try again.' : undefined) }
  }
  if (!(await allow(`order:${await clientIp()}`, 15, 3600)) || !(await allow(`order:${p.data.phone}`, 6, 3600))) return { error: 'We received several orders in a short time. Please message us on WhatsApp to place this one.' }
  const u = await currentUser()
  let order
  try { order = await placeOrder(p.data, u?.id ?? null) }
  catch (e) {
    if (e instanceof OrderError) return e.field ? { fields: { [e.field]: e.message } } : { error: e.message, stale: true }
    console.error('checkout failed', e)
    return { error: 'We could not place your order. Nothing was charged. Please try again, or message us on WhatsApp.' }
  }
  try { return { url: (await startPayment(p.data.method, order)) ?? `/order/${order.token}?new=1` } }
  catch (e) { console.error('payment start failed', e); return { url: `/order/${order.token}?new=1&pay=error` } }
}

export async function retryPayment(token: string): Promise<CheckoutResult> {
  if (!(await allow(`pay:${await clientIp()}`, 15, 3600))) return { error: busy }
  const o = await findOrder({ token })
  if (!o || o.payment_status === 'paid' || ['cancelled', 'returned', 'delivered'].includes(o.status)) return { error: 'This order cannot be paid online.' }
  try { const url = await startPayment(o.payment_method, o); return url ? { url } : { error: 'This order is not set to be paid online.' } }
  catch (e) { console.error('payment retry failed', e); return { error: 'The payment service is not responding. Please try again shortly, or message us.' } }
}

/** Lets a customer whose online payment did not go through keep the order and pay the courier instead. */
export async function switchToCod(token: string): Promise<CheckoutResult> {
  const { getSettings } = await import('@/lib/settings')
  if (!(await getSettings()).payments.cod) return { error: 'Cash on delivery is not available right now.' }
  await sql`update orders set payment_method = 'cod', payment_status = 'unpaid' where token = ${token} and payment_status in ('unpaid', 'failed') and payment_method in ('bkash', 'sslcommerz') and status in ('pending', 'confirmed')`
  return { url: `/order/${encodeURIComponent(token)}` }
}

export async function track(_: FormState, form: FormData): Promise<FormState> {
  if (!(await allow(`track:${await clientIp()}`, 20, 900))) return { error: busy }
  const o = await findOrder({ number: String(form.get('number') ?? '').trim().toUpperCase(), phone: normalisePhone(String(form.get('phone') ?? '')) })
  if (!o) return { error: 'We could not find an order with that number and phone. Please check both.' }
  redirect(`/order/${o.token}`)
}

/** Reviews can only be written from a delivered order, by someone holding its private link. */
export async function review(_: FormState, form: FormData): Promise<FormState> {
  const o = await findOrder({ token: String(form.get('token') ?? '') })
  const item = o?.items.find((i) => i.id === Number(form.get('item')))
  if (!o || !item?.product_id || o.status !== 'delivered') return { error: 'You can review a product once its order is delivered.' }
  const rating = Number(form.get('rating')), body = String(form.get('body') ?? '').trim()
  if (!(rating >= 1 && rating <= 5)) return { error: 'Choose a rating from 1 to 5.' }
  if (body.length > 1500) return { error: 'Please keep your review under 1,500 characters.' }
  await sql`insert into reviews ${sql({ order_item_id: item.id, product_id: item.product_id, name: o.name.split(/\s+/)[0], rating: Math.round(rating), body })} on conflict do nothing`
  return { ok: 'Thank you. Your review will appear once we have checked it.' }
}
