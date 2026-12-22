import 'server-only'
import { sql } from '../db'
import { siteUrl } from '../format'

type OrderRef = { id: number; number: string; token: string; total: number }
type Json = Record<string, unknown>
const TIMEOUT = 25_000

async function call(url: string, init: RequestInit): Promise<Json> {
  const r = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT) })
  const body = await r.text()
  try { return JSON.parse(body) } catch { throw new Error(`Payment provider sent an unreadable reply (HTTP ${r.status})`) }
}

/** The only function that marks an online order as paid. Callers must have a provider-verified transaction. */
async function settle(paymentId: number, trxId: string, raw: Json) {
  await sql.begin(async (tx) => {
    const [p] = await tx<{ order_id: number; status: string }[]>`select order_id, status from payments where id = ${paymentId} for update`
    if (!p || p.status === 'succeeded') return
    await tx`update payments set status = 'succeeded', trx_id = ${trxId}, raw = ${tx.json(raw as never)}, updated_at = now() where id = ${paymentId}`
    await tx`update orders set payment_status = 'paid' where id = ${p.order_id}`
  })
}
export async function fail(paymentId: number, status: 'failed' | 'cancelled', raw: Json = {}) {
  await sql.begin(async (tx) => {
    const [p] = await tx<{ order_id: number }[]>`update payments set status = ${status}, raw = ${tx.json(raw as never)}, updated_at = now() where id = ${paymentId} and status = 'initiated' returning order_id`
    if (p) await tx`update orders set payment_status = 'failed' where id = ${p.order_id} and payment_status = 'unpaid'`
  })
}

/* ---------------- bKash Tokenized Checkout ---------------- */
const bk = () => (process.env.BKASH_BASE_URL ?? 'https://tokenized.pay.bka.sh/v1.2.0-beta').replace(/\/$/, '') + '/tokenized/checkout'
let token: { value: string; until: number } | null = null
async function bkToken() {
  if (token && token.until > Date.now()) return token.value
  const r = await call(`${bk()}/token/grant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', username: process.env.BKASH_USERNAME!, password: process.env.BKASH_PASSWORD! },
    body: JSON.stringify({ app_key: process.env.BKASH_APP_KEY, app_secret: process.env.BKASH_APP_SECRET }),
  })
  if (typeof r.id_token !== 'string') throw new Error(`bKash refused the credentials: ${r.statusMessage ?? r.msg ?? 'unknown reason'}`)
  token = { value: r.id_token, until: Date.now() + (Number(r.expires_in ?? 3600) - 300) * 1000 }
  return token.value
}
const bkCall = async (path: string, body: Json) =>
  call(`${bk()}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: await bkToken(), 'X-APP-Key': process.env.BKASH_APP_KEY! }, body: JSON.stringify(body) })

async function startBkash(o: OrderRef) {
  const [p] = await sql<{ id: number }[]>`insert into payments (order_id, provider, amount) values (${o.id}, 'bkash', ${o.total}) returning id`
  const r = await bkCall('create', { mode: '0011', payerReference: o.number, callbackURL: `${siteUrl()}/api/pay/bkash`, amount: o.total.toFixed(2), currency: 'BDT', intent: 'sale', merchantInvoiceNumber: `${o.number}-${p.id}` })
  if (r.statusCode !== '0000' || typeof r.bkashURL !== 'string') { await fail(p.id, 'failed', r); throw new Error(`bKash could not start the payment: ${r.statusMessage ?? ''}`) }
  await sql`update payments set provider_ref = ${String(r.paymentID)} where id = ${p.id}`
  return r.bkashURL
}

/** Called when bKash sends the customer back. The browser's word is never trusted: we execute, then check. */
export async function finishBkash(paymentID: string, status: string): Promise<string | null> {
  const [p] = await sql<{ id: number; amount: number; status: string; token: string }[]>`select p.id, p.amount, p.status, o.token from payments p join orders o on o.id = p.order_id where p.provider = 'bkash' and p.provider_ref = ${paymentID}`
  if (!p) return null
  if (p.status === 'succeeded') return p.token
  if (status !== 'success') { await fail(p.id, status === 'cancel' ? 'cancelled' : 'failed', { status }); return p.token }
  let r = await bkCall('execute', { paymentID }).catch(() => ({}) as Json)
  if (r.transactionStatus !== 'Completed') r = await bkCall('payment/status', { paymentID })
  if (r.transactionStatus === 'Completed' && Number(r.amount) === p.amount && r.currency === 'BDT' && r.trxID) await settle(p.id, String(r.trxID), r)
  else await fail(p.id, 'failed', r)
  return p.token
}

/* ---------------- SSLCommerz ---------------- */
const sz = () => (process.env.SSLCZ_BASE_URL ?? 'https://securepay.sslcommerz.com').replace(/\/$/, '')

async function startSsl(o: OrderRef) {
  const [d] = await sql<{ name: string; phone: string; address: string; district: string; n: number }[]>`select name, phone, address, district, (select sum(qty)::int from order_items where order_id = ${o.id}) as n from orders where id = ${o.id}`
  const [p] = await sql<{ id: number }[]>`insert into payments (order_id, provider, amount) values (${o.id}, 'sslcommerz', ${o.total}) returning id`
  const tran = `${o.number}-${p.id}`
  await sql`update payments set provider_ref = ${tran} where id = ${p.id}`
  const back = `${siteUrl()}/api/pay/sslcommerz`
  const r = await call(`${sz()}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      store_id: process.env.SSLCZ_STORE_ID!, store_passwd: process.env.SSLCZ_STORE_PASSWORD!, total_amount: o.total.toFixed(2), currency: 'BDT', tran_id: tran,
      success_url: `${back}?r=success`, fail_url: `${back}?r=fail`, cancel_url: `${back}?r=cancel`, ipn_url: `${back}?r=ipn`,
      cus_name: d.name, cus_email: `orders@${new URL(siteUrl()).hostname}`, cus_add1: d.address, cus_city: d.district, cus_country: 'Bangladesh', cus_phone: d.phone,
      shipping_method: 'Courier', num_of_item: String(d.n), ship_name: d.name, ship_add1: d.address, ship_city: d.district, ship_postcode: '1000', ship_country: 'Bangladesh', cus_postcode: '1000',
      product_name: `Order ${o.number}`, product_category: 'Fashion', product_profile: 'physical-goods',
    }),
  })
  if (r.status !== 'SUCCESS' || typeof r.GatewayPageURL !== 'string') { await fail(p.id, 'failed', r); throw new Error(`SSLCommerz could not start the payment: ${r.failedreason ?? ''}`) }
  return r.GatewayPageURL
}

export async function finishSsl(tran: string, valId: string | null, result: string): Promise<string | null> {
  const [p] = await sql<{ id: number; amount: number; status: string; token: string }[]>`select p.id, p.amount, p.status, o.token from payments p join orders o on o.id = p.order_id where p.provider = 'sslcommerz' and p.provider_ref = ${tran}`
  if (!p) return null
  if (p.status === 'succeeded') return p.token
  if (!valId) { if (result === 'fail' || result === 'cancel') await fail(p.id, result === 'cancel' ? 'cancelled' : 'failed', { result }); return p.token }
  const q = new URLSearchParams({ val_id: valId, store_id: process.env.SSLCZ_STORE_ID!, store_passwd: process.env.SSLCZ_STORE_PASSWORD!, format: 'json' })
  const r = await call(`${sz()}/validator/api/validationserverAPI.php?${q}`, { method: 'GET' })
  const valid = (r.status === 'VALID' || r.status === 'VALIDATED') && r.tran_id === tran && Number(r.currency_amount ?? r.amount) === p.amount && (r.currency_type ?? r.currency) === 'BDT' && String(r.risk_level ?? '0') === '0'
  if (valid) await settle(p.id, String(r.bank_tran_id ?? valId), r)
  else await fail(p.id, 'failed', r)
  return p.token
}

export async function startPayment(method: string, o: OrderRef): Promise<string | null> {
  if (method === 'bkash') return startBkash(o)
  if (method === 'sslcommerz') return startSsl(o)
  return null
}
