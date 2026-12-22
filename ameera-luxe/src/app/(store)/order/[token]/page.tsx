import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { findOrder } from '@/lib/orders'
import { getSettings } from '@/lib/settings'
import { dateTime, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, taka, whatsapp } from '@/lib/format'
import { PayAgain, PurchasePing, ReviewForm } from '@/components/order-actions'

export const metadata: Metadata = { title: 'Your order', robots: { index: false }, referrer: 'no-referrer' }
const STEPS = ['pending', 'confirmed', 'packed', 'shipped', 'delivered']
export default async function OrderPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ new?: string; pay?: string }> }) {
  const [o, s, q] = await Promise.all([params.then((p) => findOrder({ token: p.token })), getSettings(), searchParams])
  if (!o) notFound()
  const closed = o.status === 'cancelled' || o.status === 'returned'
  const online = ['bkash', 'sslcommerz'].includes(o.payment_method)
  const owed = online && o.payment_status !== 'paid' && o.payment_status !== 'refunded' && !closed
  const at = STEPS.indexOf(o.status)
  return (
    <div className="wrap max-w-5xl pt-10 pb-24 md:pt-16">
      {q.new && !owed && !closed && <PurchasePing number={o.number} total={o.total} items={o.items.map((i) => ({ id: i.product_id ?? i.id, name: i.name, price: i.price, qty: i.qty }))} />}
      <h1 className="display-2">{closed ? `Order ${ORDER_STATUS[o.status].toLowerCase()}` : owed ? 'Your order is waiting for payment' : q.new ? `Thank you, ${o.name.split(/\s+/)[0]}` : 'Your order'}</h1>
      <p className="mt-4 text-lg">Order <strong className="font-semibold" data-order-number>{o.number}</strong>, placed {dateTime(o.created_at)}</p>
      {!closed && !owed && o.status === 'pending' && <p className="mt-2 max-w-xl text-cocoa">We will call or message {o.phone} to confirm it. Save this page, or use your order number and phone to find it again.</p>}
      {owed && <div className="mt-6 border-l-2 border-gold pl-5"><p>{q.pay === 'error' ? 'We could not open the payment page.' : o.payment_status === 'failed' ? 'The payment was not completed, so nothing was recorded as paid.' : 'We have not received your payment yet.'} Your items are saved.</p><PayAgain token={o.token} cod={s.payments.cod} /></div>}
      {!closed && (
        <ol className="mt-10 grid gap-y-3 md:grid-cols-5" aria-label="Progress">{STEPS.map((x, i) => { const e = o.events.find((v) => v.status === x); return <li key={x} aria-current={i === at ? 'step' : undefined} className={`border-l-2 pl-4 md:border-t-2 md:border-l-0 md:pt-3 md:pr-3 md:pl-0 ${i <= at ? 'border-gold' : 'border-espresso/15 text-cocoa'}`}><span className={i === at ? 'font-medium' : ''}>{ORDER_STATUS[x]}</span>{e && <span className="block text-sm text-cocoa">{dateTime(e.created_at)}</span>}{e?.note && <span className="block text-sm">{e.note}</span>}</li> })}</ol>
      )}
      <div className="mt-12 grid gap-10 lg:grid-cols-12">
        <ul className="divide-y divide-espresso/15 border-y border-espresso/15 lg:col-span-7">{o.items.map((i) => (
          <li key={i.id} className="grid grid-cols-[4.5rem_1fr] gap-4 py-5"><span className="relative aspect-[4/5] bg-beige/60">{i.image && <Image src={i.image} alt="" fill sizes="72px" className="object-cover mix-blend-multiply" />}</span><div><p className="flex justify-between gap-3 font-medium"><span>{i.name}</span><span className="tabular-nums">{taka(i.price * i.qty)}</span></p><p className="text-sm text-cocoa">{[i.color, i.size && `Size ${i.size}`, `Quantity ${i.qty}`].filter(Boolean).join(', ')}</p>{o.status === 'delivered' && i.product_id && (i.review_status ? <p className="mt-2 text-sm text-cocoa">{i.review_status === 'approved' ? 'Your review is published. Thank you.' : 'We have your review. Thank you.'}</p> : <ReviewForm token={o.token} item={i.id} name={i.name} />)}</div></li>))}</ul>
        <div className="space-y-6 lg:col-span-4 lg:col-start-9">
          <dl className="space-y-2 tabular-nums *:flex *:justify-between"><div><dt>Items</dt><dd>{taka(o.subtotal)}</dd></div>{o.discount > 0 && <div><dt>Discount ({o.coupon_code})</dt><dd>−{taka(o.discount)}</dd></div>}<div><dt>Delivery</dt><dd>{o.delivery ? taka(o.delivery) : 'Free'}</dd></div><div className="border-t border-espresso/20 pt-3 text-lg font-medium"><dt>Total</dt><dd>{taka(o.total)}</dd></div></dl>
          <div><h2 className="font-medium">Payment</h2><p className="text-cocoa">{PAYMENT_METHOD[o.payment_method]}. {o.payment_method === 'cod' && o.payment_status === 'unpaid' ? `Please have ${taka(o.total)} ready for the courier.` : PAYMENT_STATUS[o.payment_status] + '.'}</p></div>
          <div><h2 className="font-medium">Delivering to</h2><p className="text-cocoa">{o.name}, {o.phone}<br />{o.address}, {o.area}, {o.district}</p></div>
          <a className="btn btn-line w-full" target="_blank" rel="noopener" href={whatsapp(s.store.whatsapp, `Hello Ameera Luxe, I am writing about order ${o.number}.`)}>Message us about this order</a>
        </div>
      </div>
    </div>
  )
}
