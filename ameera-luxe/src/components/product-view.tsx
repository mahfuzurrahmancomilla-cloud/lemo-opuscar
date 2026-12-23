'use client'
import Image from 'next/image'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Card, Img, Product, Variant } from '@/lib/catalog'
import { seen, useStore } from '@/lib/bag'
import { track } from '@/lib/track'
import { BuyBox } from './buy-box'
import { Dialog } from './dialog'
import { Icon } from './icons'
import { Price, Stars } from './price'
import { ProductGrid, WishButton } from './product-card'
import { Stage3D } from './three/stage'

function Zoom({ imgs, at, close, go }: { imgs: Img[]; at: number; close: () => void; go: (n: number) => void }) {
  const [z, setZ] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { setZ(false) }, [at])
  const img = imgs[at]
  const toggle = (e: React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
    setZ(!z)
    if (!z) requestAnimationFrame(() => { const b = box.current!; b.scrollTo((b.scrollWidth - b.clientWidth) * x, (b.scrollHeight - b.clientHeight) * y) })
  }
  return (
    <div className="flex h-full flex-col" onKeyDown={(e) => { if (e.key === 'ArrowRight') go((at + 1) % imgs.length); if (e.key === 'ArrowLeft') go((at - 1 + imgs.length) % imgs.length) }}>
      <div className="flex items-center justify-between px-4 py-2"><span className="tabular-nums">{at + 1} of {imgs.length}</span><button autoFocus type="button" onClick={close} className="grid size-11 place-items-center" aria-label="Close photographs"><Icon name="close" /></button></div>
      <div ref={box} className="min-h-0 grow overflow-auto overscroll-contain" data-zoomed={z}>
        <button type="button" onClick={toggle} className={`relative block ${z ? 'h-[220%] w-[220%] cursor-zoom-out md:h-[200%] md:w-[200%]' : 'size-full cursor-zoom-in'}`} aria-label={z ? 'Zoom out' : 'Zoom in'}><Image src={img.url} alt={img.alt} fill sizes={z ? '200vw' : '100vw'} quality={75} className="object-contain mix-blend-multiply" /></button>
      </div>
      {imgs.length > 1 && <div className="flex justify-center gap-2 py-3"><button type="button" className="grid size-12 place-items-center border border-espresso/30" onClick={() => go((at - 1 + imgs.length) % imgs.length)} aria-label="Previous photograph"><Icon name="left" /></button><button type="button" className="grid size-12 place-items-center border border-espresso/30" onClick={() => go((at + 1) % imgs.length)} aria-label="Next photograph"><Icon name="arrow" /></button></div>}
    </div>
  )
}

export function ProductView({ p, phone, url, initial, children }: { p: Product; phone: string; url: string; initial?: string; children: ReactNode }) {
  const [color, setColor] = useState<string | null>(p.swatches.find((s) => s.color === initial)?.color ?? p.swatches.find((s) => !s.soldOut)?.color ?? p.swatches[0]?.color ?? null)
  const [picked, setPicked] = useState<Variant | null>(null)
  const [zoom, setZoom] = useState<number | null>(null)
  const [at, setAt] = useState(0)
  const strip = useRef<HTMLUListElement>(null)
  const own = color === null ? [] : p.images.filter((i) => i.color === color)
  const imgs = own.length ? [...own, ...p.images.filter((i) => i.color === null)] : p.images
  useEffect(() => { seen(p.slug); track('view_item', [{ id: p.id, name: p.name, price: p.price ?? 0, category: p.category }], p.price ?? 0) }, [p])
  const choose = (c: string) => { setColor(c); strip.current?.scrollTo({ left: 0 }); setAt(0); const u = new URL(location.href); u.searchParams.set('color', c); history.replaceState(history.state, '', u) }
  return (
    <div className="lg:wrap lg:grid lg:grid-cols-12 lg:gap-x-12 lg:pt-8">
      <div className="lg:col-span-7">
        <div className="relative">
          <ul ref={strip} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="no-bar flex snap-x snap-mandatory overflow-x-auto lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible">
            {imgs.map((im, i) => (
              <li key={im.url} className={`w-full shrink-0 snap-center ${i === 0 || (imgs.length % 2 === 0 && i === imgs.length - 1) ? 'lg:col-span-2' : ''}`}>
                <button type="button" onClick={() => setZoom(i)} aria-label={`Enlarge photograph ${i + 1}`} className={`relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden bg-beige/60 ${im.width > im.height * 1.15 && (i === 0 || i === imgs.length - 1) ? 'lg:aspect-[4/3]' : i === 0 && im.cutout ? 'lg:aspect-square' : ''}`}>
                  <Image src={im.url} alt={im.alt} fill priority={i === 0} sizes={i === 0 ? '(min-width: 1024px) 56vw, 100vw' : '(min-width: 1024px) 28vw, 100vw'} className={im.cutout ? 'object-contain p-[6%] mix-blend-multiply' : 'object-cover'} />
                </button>
              </li>
            ))}
          </ul>
          {imgs.length > 1 && <span className="pointer-events-none absolute bottom-3 left-3 bg-ivory/90 px-2.5 py-1 text-sm tabular-nums lg:hidden" aria-hidden>{Math.min(at + 1, imgs.length)} of {imgs.length}</span>}
          <span className="pointer-events-none absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-ivory/90 lg:top-3 lg:bottom-auto"><Icon name="zoom" className="size-5" /></span>
        </div>
        {p.model_url && <Stage3D scene="model" url={p.model_url} className="mt-4 aspect-square bg-beige/60"><p className="absolute inset-0 grid place-items-center text-cocoa">3D view</p></Stage3D>}
      </div>
      <div className="px-5 pt-7 md:px-10 lg:col-span-5 lg:px-0 lg:pt-0">
        <div className="lg:sticky lg:top-26">
          <div className="flex items-start justify-between gap-4"><h1 className="display-3 lg:text-[2.6rem]">{p.name}</h1><WishButton id={p.id} name={p.name} className="-mt-1 -mr-2 shrink-0" /></div>
          <p className="mt-3 text-xl"><span data-price aria-live="polite">{picked ? <Price price={picked.price} was={picked.was_price} /> : <Price price={p.price} was={p.was_price} max={p.max_price} />}</span></p>
          {p.is_placeholder && <p className="mt-2 border-l-2 border-gold pl-3 text-sm">This is a sample item for display. It is not for sale.</p>}
          {p.reviews > 0 && <a href="#reviews" className="mt-2 inline-flex min-h-9 items-center gap-2 text-sm"><Stars value={p.rating!} />{p.rating} from {p.reviews} {p.reviews === 1 ? 'review' : 'reviews'}</a>}
          <p className="mt-5 mb-7 max-w-prose leading-relaxed">{p.description}</p>
          <BuyBox p={p} phone={phone} url={url} color={color} onColor={choose} onPick={setPicked} sticky />
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <Dialog open={zoom != null} onClose={() => setZoom(null)} label={`Photographs of ${p.name}`} className="pop inset-0 h-dvh w-screen">{zoom != null && <Zoom imgs={imgs} at={zoom} go={setZoom} close={() => setZoom(null)} />}</Dialog>
    </div>
  )
}

export function Recent({ slug, phone }: { slug?: string; phone: string }) {
  const { recent } = useStore()
  const [items, setItems] = useState<Card[]>([])
  const key = recent.filter((s) => s !== slug).slice(0, 4).join(',')
  useEffect(() => { if (key) fetch(`/api/cards?slugs=${key}`).then((r) => r.json()).then(setItems).catch(() => {}); else setItems([]) }, [key])
  if (!items.length) return null
  return <section className="wrap pb-20 md:pb-28"><h2 className="display-3 mb-8">Recently viewed</h2><ProductGrid items={items} phone={phone} /></section>
}
