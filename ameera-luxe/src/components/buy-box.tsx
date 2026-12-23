'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Product, Variant } from '@/lib/catalog'
import { bag, ui } from '@/lib/bag'
import { track } from '@/lib/track'
import { taka, whatsapp, whatsappOrder } from '@/lib/format'
import { Icon, WhatsAppIcon } from './icons'
import { Price } from './price'

export function Qty({ value, onChange, max = 20, label }: { value: number; onChange: (n: number) => void; max?: number; label: string }) {
  return (
    <div className="inline-flex h-11 items-center border border-espresso/30" role="group" aria-label={label}>
      <button type="button" className="grid size-11 place-items-center disabled:opacity-30" disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label="One fewer"><Icon name="minus" className="size-4" /></button>
      <output className="w-7 text-center tabular-nums">{value}</output>
      <button type="button" className="grid size-11 place-items-center disabled:opacity-30" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="One more"><Icon name="plus" className="size-4" /></button>
    </div>
  )
}

type P = Pick<Product, 'id' | 'name' | 'slug' | 'price' | 'was_price' | 'max_price' | 'variants' | 'swatches' | 'size_note' | 'category'>

export function BuyBox({ p, phone, url, color, onColor, sticky, onAdded, onPick }: { p: P; phone: string; url: string; color: string | null; onColor: (c: string) => void; sticky?: boolean; onAdded?: () => void; onPick?: (v: Variant | null) => void }) {
  const router = useRouter()
  const [size, setSize] = useState<string | null>(null)
  const [qty, setQty] = useState(1)
  const [need, setNeed] = useState(false)
  const [bar, setBar] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const sizeRef = useRef<HTMLFieldSetElement>(null)

  const forColor = p.variants.filter((v) => v.color === color)
  const sizes = [...new Set(p.variants.map((v) => v.size).filter((s): s is string => !!s))]
  const variant = sizes.length ? forColor.find((v) => v.size === size) : forColor[0]
  const colorGone = forColor.length > 0 && forColor.every((v) => v.stock === 0)
  const max = variant?.stock ?? 20
  const varies = p.price != null && p.max_price != null && p.max_price > p.price
  const price = variant?.price ?? p.price
  useEffect(() => { onPick?.(variant && varies ? variant : null) }, [variant, varies, onPick])

  useEffect(() => {
    if (!sticky) return
    // The root reaches far below the screen, so this only reports the box leaving through the top, even after a jump.
    const io = new IntersectionObserver(([e]) => setBar(!e.isIntersecting), { rootMargin: '0px 0px 100000px 0px' })
    io.observe(box.current!)
    return () => io.disconnect()
  }, [sticky])

  const add = (then: 'bag' | 'checkout') => {
    if (!variant) { setNeed(true); sizeRef.current?.scrollIntoView({ block: 'center' }); return }
    bag.add(variant.id, qty)
    track('add_to_cart', [{ id: p.id, name: p.name, price: price!, qty, category: p.category }], price! * qty)
    onAdded?.()
    if (then === 'checkout') router.push('/checkout'); else ui.send({ bag: true })
  }
  const ask = whatsapp(phone, `Hello Ameera Luxe, I am interested in ${p.name}${color ? ` in ${color}` : ''}${size ? `, size ${size}` : ''}. ${url}`)
  const gone = colorGone || variant?.stock === 0
  const order = whatsappOrder(phone, [{ name: p.name, color, size, qty, price: price ?? 0 }], [url])
  const stock = colorGone || variant?.stock === 0 ? 'Sold out' : variant?.stock != null ? (variant.stock <= 3 ? `Only ${variant.stock} left` : 'In stock') : p.price == null ? 'Ask us about availability' : 'We confirm availability by phone before dispatch'

  return (
    <div>
      {p.swatches.length > 0 && (
        <fieldset>
          <legend className="text-sm"><span className="text-cocoa">Colour: </span>{color}</legend>
          <div className="mt-2 -ml-1.5 flex flex-wrap">
            {p.swatches.map((s) => (
              <label key={s.color} title={s.color} className="relative grid size-11 place-items-center">
                <input type="radio" name={`color-${p.id}`} className="peer sr-only" checked={s.color === color} onChange={() => { onColor(s.color); setQty(1) }} aria-label={s.color + (s.soldOut ? ', sold out' : '')} />
                <span className="size-8 rounded-full ring-1 ring-espresso/20 ring-offset-2 ring-offset-ivory transition peer-checked:ring-2 peer-checked:ring-espresso peer-focus-visible:ring-2 peer-focus-visible:ring-bronze" style={{ background: s.hex }} />
                {s.soldOut && <span className="absolute h-px w-9 rotate-45 bg-espresso" />}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {sizes.length > 0 && (
        <fieldset ref={sizeRef} className="mt-5" aria-describedby={need ? `need-${p.id}` : undefined}>
          <legend className="text-sm text-cocoa">Size</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {sizes.map((s) => {
              const v = forColor.find((x) => x.size === s), gone = !v || v.stock === 0
              return (
                <label key={s} className={gone ? 'opacity-35' : ''}>
                  <input type="radio" name={`size-${p.id}`} className="peer sr-only" checked={size === s} disabled={gone} onChange={() => { setSize(s); setNeed(false); setQty(1) }} />
                  <span className="grid h-11 min-w-12 place-items-center border border-espresso/30 px-3 text-[0.9375rem] transition-colors peer-checked:border-espresso peer-checked:bg-espresso peer-checked:text-ivory peer-focus-visible:outline-2 peer-focus-visible:outline-bronze hover:border-espresso">{varies && v?.price != null ? <span>{s} <span className="opacity-75">{taka(v.price)}</span></span> : s}</span>
                </label>
              )
            })}
          </div>
          {need && <p id={`need-${p.id}`} role="alert" className="mt-2 text-sm text-error">Please choose a size first.</p>}
          {p.size_note && <p className="mt-2 text-sm text-cocoa">{p.size_note}</p>}
        </fieldset>
      )}
      <div ref={box} className="mt-6">
        {p.price != null ? (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><Qty value={qty} onChange={setQty} max={max} label="Quantity" /><p className="text-sm text-cocoa" aria-live="polite">{stock}</p></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" className="btn" disabled={colorGone || variant?.stock === 0} onClick={() => add('bag')}>Add to bag</button>
              <button type="button" className="btn btn-line" disabled={colorGone || variant?.stock === 0} onClick={() => add('checkout')}>Buy now</button>
            </div>
            {gone ? <a href={ask} target="_blank" rel="noopener" className="btn btn-line mt-3 w-full"><WhatsAppIcon className="size-5" />Ask about this on WhatsApp</a>
              : <a href={order} target="_blank" rel="noopener" className="btn btn-line mt-3 w-full" data-wa-order onClick={(e) => { if (!variant) { e.preventDefault(); setNeed(true); sizeRef.current?.scrollIntoView({ block: 'center' }) } }}><WhatsAppIcon className="size-5" />Order on WhatsApp</a>}
          </>
        ) : (
          <>
            <a href={ask} target="_blank" rel="noopener" className="btn w-full"><WhatsAppIcon className="size-5" />Ask for the price on WhatsApp</a>
            <p className="mt-3 text-sm text-cocoa">This piece is sold by enquiry. We reply with the price, sizes and delivery time.</p>
          </>
        )}
      </div>
      {sticky && (
        <div className={`fixed inset-x-0 bottom-0 z-30 border-t border-espresso/15 bg-ivory px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-300 ease-luxe lg:hidden ${bar ? '' : 'translate-y-full'}`} inert={!bar} data-sticky-buy>
          <div className="flex items-center gap-4">
            <div className="min-w-0 grow"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-sm"><Price price={price} max={variant ? null : p.max_price} /></p></div>
            {p.price != null ? <button type="button" className="btn min-h-12 shrink-0 px-5" disabled={colorGone || variant?.stock === 0} onClick={() => add('bag')}>{variant || !sizes.length ? `Add · ${taka((price ?? p.price) * qty)}` : 'Choose size'}</button> : <a className="btn min-h-12 shrink-0 px-5" href={ask} target="_blank" rel="noopener">Ask the price</a>}
          </div>
        </div>
      )}
    </div>
  )
}
