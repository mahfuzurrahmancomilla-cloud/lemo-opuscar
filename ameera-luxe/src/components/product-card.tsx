'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import type { Card } from '@/lib/catalog'
import { bag, ui, useStore, wish } from '@/lib/bag'
import { syncWish } from '@/app/(store)/actions'
import { track } from '@/lib/track'
import { whatsapp } from '@/lib/format'
import { Price, Stars } from './price'
import { Icon, WhatsAppIcon } from './icons'

export function WishButton({ id, name, className = '' }: { id: number; name: string; className?: string }) {
  const on = useStore().wish.includes(id)
  return (
    <button type="button" aria-pressed={on} aria-label={on ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`} className={`grid size-11 place-items-center ${className}`}
      onClick={() => { const now = wish.toggle(id); ui.send({ say: now ? 'Saved to your wishlist' : 'Removed from your wishlist' }); void syncWish(id, now) }}>
      <Icon name="heart" className="size-[1.375rem]" fill={on} />
    </button>
  )
}

export function ProductCard({ p, phone, sizes = '(min-width: 1024px) 23vw, 47vw', priority }: { p: Card; phone: string; sizes?: string; priority?: boolean }) {
  const [shown, setShown] = useState<string | null>(null)
  const img = p.image
  const quickAdd = () => {
    if (p.one_variant && p.price != null) {
      bag.add(p.one_variant); track('add_to_cart', [{ id: p.id, name: p.name, price: p.price, category: p.category }], p.price); ui.send({ bag: true })
    } else ui.send({ quick: p.slug })
  }
  return (
    <article className="group relative flex min-w-0 flex-col" data-product={p.slug}>
      <div className="relative aspect-[4/5] overflow-hidden bg-beige/60">
        <Link href={`/product/${p.slug}`} className="absolute inset-0 block" aria-label={p.name} tabIndex={-1}>
          {img && <Image src={shown ?? img.url} alt={img.alt} fill sizes={sizes} priority={priority} className={`transition-transform duration-[1.1s] ease-luxe group-hover:scale-[1.045] ${img.cutout ? 'object-contain p-[7%] mix-blend-multiply' : 'object-cover'}`} />}
          {!shown && p.hover && !p.hover.cutout && <Image src={p.hover.url} alt="" fill sizes={sizes} loading="lazy" className="hidden object-cover opacity-0 transition-opacity duration-500 [@media(hover:hover)]:block group-hover:opacity-100" />}
        </Link>
        <WishButton id={p.id} name={p.name} className="absolute top-1 right-1" />
        {(p.sold_out || p.is_placeholder) && <span className="absolute top-3 left-3 bg-ivory px-2.5 py-1 text-xs">{p.is_placeholder ? 'Sample item' : 'Sold out'}</span>}
        <button type="button" onClick={() => ui.send({ quick: p.slug })} className="absolute inset-x-3 bottom-3 hidden min-h-11 translate-y-3 bg-ivory/95 text-sm font-medium opacity-0 transition duration-300 ease-luxe group-hover:translate-y-0 group-hover:opacity-100 hover:bg-espresso hover:text-ivory focus-visible:translate-y-0 focus-visible:opacity-100 [@media(hover:hover)]:block">Quick view</button>
      </div>
      <div className="flex grow flex-col pt-4">
        <h3 className="text-[0.9375rem] leading-snug font-medium"><Link href={`/product/${p.slug}`} className="hover:underline hover:underline-offset-4">{p.name}</Link></h3>
        <p className="mt-1 text-[0.9375rem]"><Price price={p.price} was={p.was_price} max={p.max_price} /></p>
        {p.reviews > 0 && <p className="mt-1.5 flex items-center gap-1.5 text-sm text-cocoa"><Stars value={p.rating!} />({p.reviews})</p>}
        {p.swatches.length > 1 && (
          <div className="mt-2 -ml-1.5 flex items-center" onMouseLeave={() => setShown(null)}>
            {p.swatches.slice(0, 5).map((s) => (
              <Link key={s.color} href={`/product/${p.slug}?color=${encodeURIComponent(s.color)}`} onMouseEnter={() => setShown(s.image)} aria-label={`${p.name} in ${s.color}`} title={s.color} className="grid size-7 place-items-center">
                <span className="size-3.5 rounded-full ring-1 ring-espresso/25" style={{ background: s.hex }} />
              </Link>
            ))}
            {p.swatches.length > 5 && <span className="pl-1 text-xs text-cocoa">+{p.swatches.length - 5}</span>}
          </div>
        )}
        <div className="mt-auto pt-3">
          {p.price == null ? (
            <a href={whatsapp(phone, `Hello Ameera Luxe, what is the price of the ${p.name}?`)} target="_blank" rel="noopener" className="flex min-h-11 w-full items-center justify-center gap-2 border border-espresso/30 px-2 text-sm font-medium transition-colors hover:border-espresso hover:bg-espresso hover:text-ivory"><WhatsAppIcon className="size-4" />Ask the price</a>
          ) : (
            <button type="button" disabled={p.sold_out} onClick={quickAdd} className="min-h-11 w-full border border-espresso/30 px-2 text-sm font-medium transition-colors enabled:hover:border-espresso enabled:hover:bg-espresso enabled:hover:text-ivory disabled:text-cocoa">{p.sold_out ? 'Sold out' : p.one_variant ? 'Add to bag' : 'Choose options'}</button>
          )}
        </div>
      </div>
    </article>
  )
}
export function ProductGrid({ items, phone, eager = 0 }: { items: Card[]; phone: string; eager?: number }) {
  return <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 md:gap-y-14 lg:grid-cols-4">{items.map((p, i) => <li key={p.id} className="flex *:w-full"><ProductCard p={p} phone={phone} priority={i < eager} /></li>)}</ul>
}
