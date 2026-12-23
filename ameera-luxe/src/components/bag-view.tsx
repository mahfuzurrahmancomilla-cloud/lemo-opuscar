'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Quote } from '@/lib/orders'
import { bag, useStore } from '@/lib/bag'
import { taka, whatsappOrder } from '@/lib/format'
import { Icon, WhatsAppIcon } from './icons'
import { Qty } from './buy-box'

/** Always shows the server's current prices for what is in the bag. */
export function useQuote(district?: string) {
  const { bag: items, coupon } = useStore()
  const [quote, setQuote] = useState<Quote | null>(null)
  const [error, setError] = useState(false)
  const [n, setN] = useState(0)
  const seq = useRef(0)
  const key = JSON.stringify([items, coupon, district])
  useEffect(() => {
    const mine = ++seq.current
    const [its, code, dist] = JSON.parse(key)
    if (!its.length) { setQuote(null); return }
    fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: its, coupon: code || undefined, district: dist || undefined }) })
      .then(async (r) => { if (!r.ok) throw 0; return (await r.json()) as Quote })
      .then((q) => { if (mine !== seq.current) return; setError(false); setQuote(q); if (q.missing.length) bag.remove(q.missing) })
      .catch(() => mine === seq.current && setError(true))
  }, [key, n])
  return { quote: items.length ? quote : null, items, coupon, error, retry: useCallback(() => setN((x) => x + 1), []) }
}

export function Lines({ quote, onNavigate }: { quote: Quote; onNavigate?: () => void }) {
  return (
    <ul className="divide-y divide-espresso/15">
      {quote.lines.map((l) => (
        <li key={l.variantId} className="grid grid-cols-[5.5rem_1fr] gap-4 py-5">
          <Link href={`/product/${l.slug}`} onClick={onNavigate} tabIndex={-1} aria-hidden className="relative aspect-[4/5] bg-beige/60">{l.image && <Image src={l.image} alt="" fill sizes="88px" className="object-cover mix-blend-multiply" />}</Link>
          <div className="flex min-w-0 flex-col">
            <div className="flex justify-between gap-3"><Link href={`/product/${l.slug}`} onClick={onNavigate} className="leading-snug font-medium">{l.name}</Link><span className="shrink-0 tabular-nums">{taka(l.price * l.qty)}</span></div>
            <p className="mt-0.5 text-sm text-cocoa">{[l.color, l.size && `Size ${l.size}`].filter(Boolean).join(', ')}</p>
            {l.problem && <p className="mt-1 text-sm text-error" role="alert">{l.problem}</p>}
            <div className="mt-auto flex items-center justify-between pt-2">
              <Qty value={l.qty} max={l.max ?? 20} onChange={(q) => bag.qty(l.variantId, q)} label={`Quantity of ${l.name}`} />
              <button type="button" onClick={() => bag.remove([l.variantId])} className="grid size-11 place-items-center text-cocoa hover:text-espresso" aria-label={`Remove ${l.name}`}><Icon name="trash" className="size-5" /></button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Totals({ quote, district }: { quote: Quote; district?: string }) {
  const row = 'flex justify-between gap-4'
  return (
    <dl className="space-y-2 text-[0.9375rem] tabular-nums">
      <div className={row}><dt>Items</dt><dd>{taka(quote.subtotal)}</dd></div>
      {quote.discount > 0 && <div className={`${row} text-ok`}><dt>Discount ({quote.coupon?.code})</dt><dd>−{taka(quote.discount)}</dd></div>}
      <div className={row}><dt>Delivery</dt><dd>{quote.delivery == null ? <span className="text-cocoa">Shown when you choose your district</span> : quote.delivery === 0 ? 'Free' : taka(quote.delivery)}</dd></div>
      <div className={`${row} border-t border-espresso/20 pt-3 text-lg font-medium`}><dt>{quote.delivery == null && !district ? 'Total before delivery' : 'Total to pay'}</dt><dd data-total>{taka(quote.total)}</dd></div>
    </dl>
  )
}

export function CouponBox({ quote }: { quote: Quote }) {
  const { coupon } = useStore()
  const [v, setV] = useState('')
  // Not a nested form: this box also sits inside the checkout form, where Enter must not place the order.
  const apply = () => { if (v.trim()) bag.coupon(v.trim().toUpperCase()) }
  if (quote.coupon?.ok) return <p className="flex items-center justify-between text-sm"><span className="text-ok">{quote.coupon.code}: {quote.coupon.message}</span><button type="button" className="min-h-11 underline underline-offset-4" onClick={() => bag.coupon('')}>Remove</button></p>
  return (
    <div>
      <label htmlFor="coupon" className="text-sm text-cocoa">Coupon code</label>
      <div className="mt-1 flex"><input id="coupon" value={v} onChange={(e) => { setV(e.target.value); if (coupon) bag.coupon('') }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply() } }} className="field grow uppercase" autoComplete="off" aria-describedby="coupon-msg" /><button type="button" onClick={apply} className="btn btn-line min-h-12 shrink-0 border-l-0 px-5">Apply</button></div>
      <p id="coupon-msg" className="mt-1 text-sm text-error" aria-live="polite">{coupon && quote.coupon && !quote.coupon.ok ? quote.coupon.message : ''}</p>
    </div>
  )
}

/** `details` adds what the customer has already typed at checkout. */
export function WhatsAppOrder({ quote, phone, details, className = '' }: { quote: Quote; phone: string; details?: () => string[]; className?: string }) {
  if (!quote.lines.length || quote.lines.some((l) => l.problem)) return null
  const href = (extra: string[]) => whatsappOrder(phone, quote.lines, [
    quote.discount > 0 ? `Discount (${quote.coupon?.code}): -${taka(quote.discount)}` : '',
    quote.delivery == null ? '' : `Delivery: ${quote.delivery ? taka(quote.delivery) : 'Free'}`,
    `${quote.delivery == null ? 'Total before delivery' : 'Total'}: ${taka(quote.total)}`, ...extra])
  return <a href={href([])} onClick={(e) => { if (details) e.currentTarget.href = href(details()) }} target="_blank" rel="noopener" className={`btn btn-line w-full ${className}`} data-wa-order><WhatsAppIcon className="size-5" />Order on WhatsApp</a>
}
