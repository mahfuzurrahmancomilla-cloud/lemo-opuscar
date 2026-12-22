'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { checkout } from '@/app/(store)/actions'
import { bag } from '@/lib/bag'
import { DISTRICTS } from '@/lib/districts'
import { isPhone, normalisePhone, taka, whatsapp } from '@/lib/format'
import type { PayMethod } from '@/lib/settings'
import { track } from '@/lib/track'
import { CouponBox, Totals, useQuote } from './bag-view'
import { Field } from './forms'
import { WhatsAppIcon } from './icons'

type Method = { id: PayMethod; label: string; note: string; number?: string }
type Delivery = { inside_dhaka: number; outside_dhaka: number; inside_eta: string; outside_eta: string }

export function Checkout({ methods, phone, delivery, initial }: { methods: Method[]; phone: string; delivery: Delivery; initial: { name: string; phone: string; district: string; area: string; address: string } }) {
  const router = useRouter()
  const [district, setDistrict] = useState(initial.district)
  const [method, setMethod] = useState<PayMethod | ''>(methods.length === 1 ? methods[0].id : '')
  const [err, setErr] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const key = useRef('')
  const begun = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const { quote, items, error, retry } = useQuote(district)
  const m = methods.find((x) => x.id === method)

  useEffect(() => { if (quote && !begun.current) { begun.current = true; track('begin_checkout', quote.lines.map((l) => ({ id: l.productId, name: l.name, price: l.price, qty: l.qty, category: l.category })), quote.subtotal) } }, [quote])

  const check = (name: string, v: string) => {
    const t = v.trim()
    const e = name === 'name' && t.length < 2 ? 'Enter the full name of the person receiving the parcel.' : name === 'phone' && !isPhone(normalisePhone(t)) ? 'Enter an 11-digit mobile number, for example 01712345678.' : name === 'area' && t.length < 2 ? 'Enter your area or thana.' : name === 'address' && t.length < 6 ? 'Enter the house, road and any landmark.' : ''
    setErr((x) => { const n = { ...x }; if (e) n[name] = e; else delete n[name]; return n })
  }
  const show = (fields: Record<string, string>) => { setErr(fields); const first = Object.keys(fields)[0]; setTimeout(() => form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(), 0) }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!quote || busy) return
    setMsg('')
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? '')
    setBusy(true)
    // One key per attempt at this exact order: pressing twice, or a retry after a dropped connection, never orders twice.
    key.current ||= crypto.randomUUID()
    try {
      const r = await checkout({ items: quote.lines.map((l) => ({ variantId: l.variantId, qty: l.qty })), name: get('name'), phone: get('phone'), district, area: get('area'), address: get('address'), notes: get('notes'), method: method as PayMethod, trxId: get('trxId') || undefined, coupon: quote.coupon?.ok ? quote.coupon.code : undefined, expectedTotal: quote.total, key: key.current })
      if (r.url) {
        bag.clear()
        if (r.url.startsWith('http')) location.assign(r.url); else router.push(r.url)
        return
      }
      key.current = ''
      if (r.fields) show(r.fields)
      if (r.error) setMsg(r.error)
      if (r.stale) retry()
    } catch { setMsg('We could not reach the shop. Please check your connection and press the button again. You will not be charged twice.') }
    setBusy(false)
  }

  if (!items.length && !busy) return <div className="wrap grid min-h-[60svh] place-content-center py-24 text-center"><h1 className="display-3">Your bag is empty</h1><p className="mt-3 text-cocoa">Add something you love, then come back here.</p><Link href="/shop" className="btn mx-auto mt-7">See what is new</Link></div>
  const inp = { onBlur: (e: React.FocusEvent<HTMLInputElement>) => e.target.value && check(e.target.name, e.target.value), onChange: (e: React.ChangeEvent<HTMLInputElement>) => err[e.target.name] && check(e.target.name, e.target.value) }
  const h = 'font-serif text-2xl'
  return (
    <div className="wrap pt-8 pb-24 md:pt-14">
      <h1 className="display-2 mb-8 md:mb-12">Checkout</h1>
      <form ref={form} onSubmit={submit} noValidate className="grid gap-12 lg:grid-cols-12">
        <div className="space-y-12 lg:col-span-7">
          <fieldset className="space-y-5"><legend className={`${h} mb-5`}>Where should we deliver?</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" name="name" autoComplete="name" defaultValue={initial.name} error={err.name} {...inp} />
              <Field label="Phone number" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="01XXXXXXXXX" defaultValue={initial.phone} error={err.phone} hint="We call this number to confirm your order." {...inp} />
              <Field label="District" name="district" error={err.district}><select id="f-district" name="district" className="field" value={district} aria-invalid={!!err.district || undefined} onChange={(e) => { setDistrict(e.target.value); setErr(({ district: _, ...x }) => x) }}><option value="" disabled>Choose your district</option>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select></Field>
              <Field label="Area or thana" name="area" autoComplete="address-level2" defaultValue={initial.area} error={err.area} {...inp} />
            </div>
            <Field label="Full address" name="address" autoComplete="street-address" placeholder="House, road, landmark" defaultValue={initial.address} error={err.address} {...inp} />
            <Field label="Order notes (optional)" name="notes" error={err.notes}><textarea id="f-notes" name="notes" rows={2} maxLength={500} className="field" /></Field>
            <p className="text-sm text-cocoa">Delivery is {taka(delivery.inside_dhaka)} inside Dhaka{delivery.inside_eta && ` (${delivery.inside_eta})`} and {taka(delivery.outside_dhaka)} outside Dhaka{delivery.outside_eta && ` (${delivery.outside_eta})`}.</p>
          </fieldset>
          <fieldset><legend className={`${h} mb-5`}>How would you like to pay?</legend>
            <div className="border-t border-espresso/20">
              {methods.map((x) => (
                <label key={x.id} className="flex min-h-16 items-start gap-4 border-b border-espresso/20 py-4"><input type="radio" name="method" value={x.id} checked={method === x.id} onChange={() => { setMethod(x.id); setErr(({ method: _, ...r }) => r) }} className="mt-1 size-5 shrink-0" /><span><span className="block font-medium">{x.label}</span><span className="text-sm text-cocoa">{x.note}</span></span></label>
              ))}
            </div>
            {!methods.length && <p className="text-error">Online ordering is paused. Please message us on WhatsApp to order.</p>}
            {err.method && <p role="alert" className="mt-2 text-sm text-error">{err.method}</p>}
            {m?.number && (
              <div className="mt-5 space-y-4 bg-beige/60 p-5"><p>Send <strong className="font-semibold tabular-nums">{quote ? taka(quote.total) : 'the total'}</strong> to <strong className="font-semibold tabular-nums">{m.number}</strong> using Send Money, then enter the transaction ID from the message you receive. We check it before we pack your order.</p>
                {!district && <p className="text-sm text-error">Choose your district first, so the total includes delivery.</p>}
                <Field label="Transaction ID" name="trxId" autoComplete="off" className="uppercase" error={err.trxId} /></div>)}
          </fieldset>
        </div>
        <aside className="lg:col-span-4 lg:col-start-9"><div className="space-y-6 lg:sticky lg:top-26">
          <h2 className={h}>Your order</h2>
          {error ? <p>We could not load your bag. <button type="button" className="underline" onClick={retry}>Try again</button></p> : !quote ? <p className="text-cocoa">Loading…</p> : (
            <>
              <ul className="space-y-3 text-[0.9375rem]">{quote.lines.map((l) => <li key={l.variantId} className="flex justify-between gap-4"><span>{l.name}<span className="block text-sm text-cocoa">{[l.color, l.size && `Size ${l.size}`, l.qty > 1 && `Quantity ${l.qty}`].filter(Boolean).join(', ')}</span>{l.problem && <span className="block text-sm text-error">{l.problem}</span>}</span><span className="shrink-0 tabular-nums">{taka(l.price * l.qty)}</span></li>)}</ul>
              <Link href="/bag" className="inline-flex min-h-9 items-center text-sm"><span className="link">Change items</span></Link>
              <CouponBox quote={quote} />
              <Totals quote={quote} district={district} />
            </>
          )}
          {msg && <p role="alert" className="border-l-2 border-error pl-4 text-error">{msg}</p>}
          <button className="btn w-full" disabled={busy || !quote || !methods.length || quote.lines.some((l) => l.problem)} data-place-order>{busy ? 'Placing your order…' : method && !m?.number && method !== 'cod' ? 'Continue to payment' : 'Place order'}</button>
          <p className="text-sm text-cocoa">By ordering you agree to our <Link href="/info/terms" className="underline underline-offset-4">terms</Link> and <Link href="/info/returns" className="underline underline-offset-4">return policy</Link>.</p>
          <a href={whatsapp(phone, 'Hello Ameera Luxe, I need help with my order.')} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 text-[0.9375rem]"><WhatsAppIcon className="size-5" /><span className="link">Need help? Message us</span></a>
        </div></aside>
      </form>
    </div>
  )
}
