import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { findOrder } from '@/lib/orders'
import { dateTime, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, siteUrl, taka, whatsapp } from '@/lib/format'
import { AForm, Go, In } from '@/components/admin/ui'
import { PrintButton } from '@/components/admin/print'
import { orderPayment, orderStatus } from '../../../actions'
export const metadata: Metadata = { title: 'Order' }
const FLOW = ['pending', 'confirmed', 'packed', 'shipped', 'delivered']
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const id = Number((await params).id), o = Number.isInteger(id) ? await findOrder({ id }) : null
  if (!o) notFound()
  const closed = o.status === 'cancelled' || o.status === 'returned'
  const next = FLOW[FLOW.indexOf(o.status) + 1]
  const choices = Object.keys(ORDER_STATUS).filter((s) => s !== o.status && s !== 'pending')
  const manual = o.payment_method.endsWith('_manual'), sent = o.payments.find((p) => p.status === 'submitted')
  const msg = `Hello ${o.name.split(/\s+/)[0]}, this is Ameera Luxe about your order ${o.number} (${taka(o.total)}). You can follow it here: ${siteUrl()}/order/${o.token}`
  return (
    <>
      <Link href="/admin/orders" className="no-print text-sm text-cocoa underline underline-offset-4">All orders</Link>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4"><h1 className="display-3">{o.number}</h1><PrintButton /></div>
      <p className="text-cocoa">Placed {dateTime(o.created_at)}. <span data-status>{ORDER_STATUS[o.status]}</span>.</p>
      <div className="mt-8 grid gap-10 xl:grid-cols-[1fr_22rem]">
        <div>
          <ul className="border-t border-espresso/15">{o.items.map((i) => <li key={i.id} className="grid grid-cols-[4rem_1fr_auto] gap-4 border-b border-espresso/15 py-4"><span className="relative aspect-[4/5] bg-beige/60">{i.image && <Image src={i.image} alt="" fill sizes="64px" className="object-cover mix-blend-multiply" />}</span><span><span className="block font-medium">{i.name}</span><span className="text-cocoa">{[i.color, i.size && `Size ${i.size}`].filter(Boolean).join(', ')}</span><span className="block">{i.qty} × {taka(i.price)}</span></span><span className="font-medium tabular-nums">{taka(i.price * i.qty)}</span></li>)}</ul>
          <dl className="mt-4 ml-auto max-w-xs space-y-1.5 tabular-nums *:flex *:justify-between"><div><dt>Items</dt><dd>{taka(o.subtotal)}</dd></div>{o.discount > 0 && <div><dt>Discount ({o.coupon_code})</dt><dd>−{taka(o.discount)}</dd></div>}<div><dt>Delivery</dt><dd>{taka(o.delivery)}</dd></div><div className="border-t border-espresso/20 pt-2 text-lg font-medium"><dt>Total</dt><dd>{taka(o.total)}</dd></div></dl>
          <div className="mt-8 grid gap-8 sm:grid-cols-2">
            <div><h2 className="font-medium">Deliver to</h2><p className="mt-1">{o.name}<br /><a href={`tel:${o.phone}`} className="underline underline-offset-4">{o.phone}</a><br />{o.address}<br />{o.area}, {o.district}</p>{o.notes && <p className="mt-3 border-l-2 border-gold pl-3">{o.notes}</p>}<a className="no-print mt-3 inline-block text-sm underline underline-offset-4" target="_blank" rel="noopener" href={whatsapp(o.phone, msg)}>Message on WhatsApp</a></div>
            <div><h2 className="font-medium">History</h2><ul className="mt-1 space-y-2">{o.events.map((e, i) => <li key={i}>{ORDER_STATUS[e.status]}<span className="block text-sm text-cocoa">{dateTime(e.created_at)}{e.note && `: ${e.note}`}</span></li>)}</ul></div>
          </div>
        </div>
        <div className="space-y-10">
          <section><h2 className="font-medium">Payment</h2><p className="mt-1">{PAYMENT_METHOD[o.payment_method]}. <span data-pay>{PAYMENT_STATUS[o.payment_status]}</span>.</p>
            {o.payments.length > 0 && <ul className="mt-2 space-y-1 text-sm text-cocoa">{o.payments.map((p) => <li key={p.id}>{taka(p.amount)}, {p.status}{p.trx_id && <>, transaction <strong className="font-medium text-espresso">{p.trx_id}</strong></>}, {dateTime(p.created_at)}</li>)}</ul>}
            <div className="no-print mt-4 flex flex-wrap gap-2">
              {manual && sent && <><p className="text-sm">Find this transaction in your own bKash or Nagad app and check the amount is {taka(o.total)} before you accept it.</p><Go action={orderPayment} values={{ id, to: 'paid' }} label="Money received" tone="btn" /><Go action={orderPayment} values={{ id, to: 'failed' }} label="Not found" tone="danger" /></>}
              {o.payment_method === 'cod' && o.payment_status === 'unpaid' && !closed && <Go action={orderPayment} values={{ id, to: 'paid' }} label="Cash received" confirm={`Record ${taka(o.total)} as received?`} />}
              {o.payment_status === 'paid' && <Go action={orderPayment} values={{ id, to: 'refunded' }} label="Mark as refunded" confirm="This only records the refund. Send the money back yourself first. Continue?" />}
            </div>
          </section>
          {closed ? <p className="border-l-2 border-gold pl-4">This order is closed. Counted stock went back to the shop.</p> : (
            <section className="no-print"><h2 className="font-medium">Update order</h2><AForm key={o.status} action={orderStatus} submit="Update order" className="mt-2 space-y-4"><input type="hidden" name="id" value={id} /><label className="block text-sm">New status<select name="status" className="field mt-1" defaultValue={next ?? ''}>{!next && <option value="">Choose</option>}{choices.map((s) => <option key={s} value={s}>{ORDER_STATUS[s]}</option>)}</select></label><In label="Note for the customer (optional)" name="note" placeholder="Courier and tracking number" maxLength={300} hint="Shown on their order page." /></AForm></section>
          )}
        </div>
      </div>
    </>
  )
}
