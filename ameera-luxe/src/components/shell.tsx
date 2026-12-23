'use client'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { Card, Category, Product } from '@/lib/catalog'
import { ui, useStore, wish } from '@/lib/bag'
import { mergeWish } from '@/app/(store)/actions'
import { whatsapp } from '@/lib/format'
import { Dialog } from './dialog'
import { Icon, WhatsAppIcon } from './icons'
import { Logo } from './emblem'
import { Lines, Totals, useQuote, WhatsAppOrder } from './bag-view'
import { BuyBox } from './buy-box'
import { Price } from './price'

type ShellProps = { categories: Category[]; phone: string; store: { whatsapp: string; address: string; instagram: string; facebook: string; announcement: string }; signedIn: boolean }

export function Header({ categories, store, signedIn, phone }: ShellProps) {
  const path = usePathname()
  const router = useRouter()
  const { bag: items, wish: saved } = useStore()
  const count = items.reduce((n, i) => n + i.qty, 0)
  const [panel, setPanel] = useState<null | 'menu' | 'search' | 'bag'>(null)
  const [quick, setQuick] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const [top, setTop] = useState(true)
  const sentinel = useRef<HTMLDivElement>(null)

  useEffect(() => ui.on((e) => {
    if (e.bag) { setQuick(null); setPanel('bag') }
    if (e.search) setPanel('search')
    if (e.quick) setQuick(e.quick)
    if (e.say) { setSaid(e.say); setTimeout(() => setSaid(''), 2600) }
  }), [])
  useEffect(() => { setPanel(null); setQuick(null) }, [path])
  useEffect(() => { const io = new IntersectionObserver(([e]) => setTop(e.isIntersecting)); io.observe(sentinel.current!); return () => io.disconnect() }, [])
  useEffect(() => { if (signedIn) void mergeWish(JSON.parse(localStorage.getItem('ameera-luxe') ?? '{}').wish ?? []).then(wish.merge) }, [signedIn])

  const dark = path === '/' && top
  const icon = 'relative grid size-11 place-items-center'
  return (
    <>
      <div ref={sentinel} className="absolute top-0 h-[60svh] w-px" aria-hidden />
      {store.announcement && path !== '/' && <p className="bg-espresso px-4 py-2 text-center text-[0.8125rem] text-ivory">{store.announcement}</p>}
      <header className={`${path === '/' ? 'fixed inset-x-0' : 'sticky'} top-0 z-40 transition-colors duration-500 ${dark ? 'text-ivory' : 'bg-ivory/95 text-espresso shadow-[0_1px_0_rgb(36_28_24/0.1)] backdrop-blur'}`}>
        <div className="wrap grid h-18 grid-cols-[1fr_auto_1fr] items-center">
          <div className="flex items-center">
            <button type="button" className={`${icon} -ml-2.5 xl:hidden`} onClick={() => setPanel('menu')} aria-label="Open menu"><Icon name="menu" /></button>
            <button type="button" className={`${icon} xl:hidden`} onClick={() => setPanel('search')} aria-label="Search"><Icon name="search" /></button>
            <nav aria-label="Shop" className="hidden gap-6 text-[0.875rem] whitespace-nowrap xl:flex">
              <Link href="/shop" className="py-3 underline-offset-8 hover:underline">New in</Link>
              {categories.slice(0, 3).map((c) => <Link key={c.id} href={`/shop/${c.slug}`} className="py-3 underline-offset-8 hover:underline">{c.name.replace('Ladies ', '').replace('Attar & Perfumes', 'Fragrance')}</Link>)}
              {categories.slice(3).map((c) => <Link key={c.id} href={`/shop/${c.slug}`} className="py-3 underline-offset-8 hover:underline">{c.name.replace("Men's ", '').replace('Fashion ', '')}</Link>)}
            </nav>
          </div>
          <Link href="/" aria-label="Ameera Luxe, home"><Logo className="max-sm:[&>svg]:h-8" /></Link>
          <div className="flex items-center justify-end">
            <button type="button" className={`${icon} hidden xl:grid`} onClick={() => setPanel('search')} aria-label="Search"><Icon name="search" /></button>
            <Link href="/account" className={`${icon} hidden sm:grid`} aria-label={signedIn ? 'Your account' : 'Sign in'}><Icon name="user" /></Link>
            <Link href="/wishlist" className={icon} aria-label={`Wishlist, ${saved.length} saved`}><Icon name="heart" />{saved.length > 0 && <Badge n={saved.length} />}</Link>
            <button type="button" className={`${icon} -mr-2.5`} onClick={() => setPanel('bag')} aria-label={`Open bag, ${count} items`} data-open-bag><Icon name="bag" />{count > 0 && <Badge n={count} />}</button>
          </div>
        </div>
      </header>

      <Dialog open={panel === 'menu'} onClose={() => setPanel(null)} label="Menu" className="drawer-l inset-y-0 left-0 h-dvh w-[min(26rem,92vw)] overflow-y-auto">
        <div className="flex min-h-full flex-col p-5">
          <div className="flex items-center justify-between"><Logo /><button type="button" className={`${icon} -mr-2`} onClick={() => setPanel(null)} aria-label="Close menu"><Icon name="close" /></button></div>
          <nav aria-label="Menu" className="mt-8 flex flex-col font-serif text-[1.75rem] leading-none">
            {[{ href: '/shop', name: 'New in' }, ...categories.map((c) => ({ href: `/shop/${c.slug}`, name: c.name }))].map((l) => <Link key={l.href} href={l.href} onClick={() => setPanel(null)} className="py-3">{l.name}</Link>)}
          </nav>
          <nav aria-label="Help" className="mt-auto grid grid-cols-2 gap-x-4 border-t border-espresso/15 pt-6 *:py-2.5">
            {[['/account', signedIn ? 'Your account' : 'Sign in'], ['/track', 'Track an order'], ['/wishlist', 'Wishlist'], ['/info/delivery', 'Delivery'], ['/info/returns', 'Returns'], ['/contact', 'Showroom']].map(([h, t]) => <Link key={h} href={h} onClick={() => setPanel(null)}>{t}</Link>)}
          </nav>
        </div>
      </Dialog>

      <Dialog open={panel === 'search'} onClose={() => setPanel(null)} label="Search" className="drawer-t inset-x-0 top-0 max-h-dvh w-screen overflow-y-auto">
        <Search onDone={() => setPanel(null)} categories={categories} go={(q) => { setPanel(null); router.push(`/shop?q=${encodeURIComponent(q)}`) }} />
      </Dialog>
      <Dialog open={panel === 'bag'} onClose={() => setPanel(null)} label="Your bag" className="drawer-r inset-y-0 right-0 left-auto h-dvh w-[min(29rem,100vw)]"><BagPanel phone={phone} close={() => setPanel(null)} /></Dialog>
      <Dialog open={!!quick} onClose={() => setQuick(null)} label="Quick view" className="pop inset-0 m-auto h-fit max-h-[92dvh] w-[min(60rem,94vw)] overflow-y-auto max-md:mb-0 max-md:w-screen">{quick && <Quick slug={quick} phone={phone} close={() => setQuick(null)} />}</Dialog>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 grid place-items-center">{said && <p className="bg-espresso px-5 py-3 text-sm text-ivory">{said}</p>}</div>
      <FloatingHelp quiet={dark} phone={phone} count={count} openBag={() => setPanel('bag')} />
    </>
  )
}
const Badge = ({ n }: { n: number }) => <span className="absolute top-0.5 right-0 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-gold px-1 text-[0.6875rem] leading-none font-semibold text-espresso tabular-nums">{n}</span>

function FloatingHelp({ quiet, phone, count, openBag }: { quiet: boolean; phone: string; count: number; openBag: () => void }) {
  const path = usePathname()
  if (path.startsWith('/checkout')) return null
  const product = path.startsWith('/product/')
  const bar = count > 0 && !quiet && !product && path !== '/bag' && !path.startsWith('/order')
  return (
    <>
      <a href={whatsapp(phone, 'Hello Ameera Luxe, I have a question.')} target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp"
        className={`fixed right-4 z-30 grid size-13 place-items-center rounded-full bg-espresso text-ivory ring-1 ring-ivory/25 transition hover:bg-gold hover:text-espresso md:right-6 md:bottom-6 ${bar ? 'bottom-24' : 'bottom-5'} ${product ? 'max-lg:hidden' : ''} ${quiet ? 'pointer-events-none opacity-0' : ''}`} tabIndex={quiet ? -1 : undefined}><WhatsAppIcon className="size-7" /></a>
      {bar && <button type="button" onClick={openBag} className="fixed inset-x-0 bottom-0 z-30 flex min-h-14 items-center justify-between bg-espresso px-5 pb-[env(safe-area-inset-bottom)] text-ivory md:hidden" data-sticky-bag><span>{count === 1 ? '1 item' : `${count} items`} in your bag</span><span className="flex items-center gap-2 font-medium">View bag <Icon name="arrow" className="size-5" /></span></button>}
    </>
  )
}

function BagPanel({ close, phone }: { close: () => void; phone: string }) {
  const { quote, items, error, retry } = useQuote()
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-espresso/15 px-5 py-3"><h2 className="font-serif text-2xl">Your bag</h2><button type="button" className="-mr-2 grid size-11 place-items-center" onClick={close} aria-label="Close bag"><Icon name="close" /></button></div>
      {!items.length ? (
        <div className="m-auto max-w-xs p-6 text-center"><p className="font-serif text-2xl">Nothing here yet</p><p className="mt-2 text-cocoa">Pieces you add will wait here for you, even if you leave and come back.</p><Link href="/shop" onClick={close} className="btn mt-6">See what is new</Link></div>
      ) : error ? (
        <div className="m-auto p-6 text-center"><p>We could not load your bag. Please check your connection.</p><button type="button" className="btn mt-5" onClick={retry}>Try again</button></div>
      ) : !quote ? <p className="m-auto text-cocoa">Loading your bag…</p> : (
        <>
          <div className="grow overflow-y-auto px-5"><Lines quote={quote} onNavigate={close} /></div>
          <div className="border-t border-espresso/15 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <Totals quote={quote} />
            <Link href="/checkout" onClick={close} className={`btn mt-5 w-full ${quote.lines.some((l) => l.problem) ? 'pointer-events-none opacity-45' : ''}`}>Check out</Link>
            <WhatsAppOrder quote={quote} phone={phone} className="mt-3" />
            <Link href="/bag" onClick={close} className="mt-1 flex min-h-11 items-center justify-center text-[0.9375rem]"><span className="link">View bag and add a coupon</span></Link>
          </div>
        </>
      )}
    </div>
  )
}

function Search({ onDone, go, categories }: { onDone: () => void; go: (q: string) => void; categories: Category[] }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<{ q: string; items: Card[]; total: number } | null>(null)
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return }
    const c = new AbortController()
    const t = setTimeout(() => fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: c.signal }).then((r) => r.json()).then((d) => setRes({ q, ...d })).catch(() => {}), 180)
    return () => { c.abort(); clearTimeout(t) }
  }, [q])
  return (
    <div className="wrap py-5 md:py-8">
      <form role="search" className="flex items-center gap-3 border-b border-espresso pb-2" onSubmit={(e) => { e.preventDefault(); if (q.trim()) go(q.trim()) }}>
        <Icon name="search" /><input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Black bag, loafer, panjabi" aria-label="Search products" className="h-12 min-w-0 grow bg-transparent font-serif text-2xl outline-none placeholder:text-cocoa/70 md:text-3xl [&::-webkit-search-cancel-button]:hidden" />
        <button type="button" className="grid size-11 place-items-center" onClick={onDone} aria-label="Close search"><Icon name="close" /></button>
      </form>
      <div className="min-h-48 pt-6" aria-live="polite">
        {!res ? <div className="flex flex-wrap gap-2">{categories.map((c) => <Link key={c.id} href={`/shop/${c.slug}`} onClick={onDone} className="flex min-h-11 items-center border border-espresso/25 px-4 text-[0.9375rem] hover:border-espresso">{c.name}</Link>)}</div>
          : res.total === 0 ? <p>Nothing matches “{res.q}”. Try a colour or a type of product, such as “red bag”.</p>
          : <>
              <ul className="grid grid-cols-2 gap-4 md:grid-cols-6">{res.items.map((p) => (
                <li key={p.id}><Link href={`/product/${p.slug}`} onClick={onDone} className="block"><span className="relative block aspect-[4/5] bg-beige/60">{p.image && <Image src={p.image.url} alt="" fill sizes="200px" className={p.image.cutout ? 'object-contain p-3 mix-blend-multiply' : 'object-cover'} />}</span><span className="mt-2 block text-sm font-medium">{p.name}</span><span className="text-sm"><Price max={p.max_price} price={p.price} was={p.was_price} /></span></Link></li>))}</ul>
              {res.total > res.items.length && <button type="button" className="mt-6 min-h-11" onClick={() => go(q)}><span className="link">See all {res.total} results</span></button>}
            </>}
      </div>
    </div>
  )
}

function Quick({ slug, phone, close }: { slug: string; phone: string; close: () => void }) {
  const [p, setP] = useState<Product | null>(null)
  const [bad, setBad] = useState(false)
  const [color, setColor] = useState<string | null>(null)
  useEffect(() => { fetch(`/api/product/${slug}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: Product) => { setP(d); setColor(d.swatches.find((s) => !s.soldOut)?.color ?? d.swatches[0]?.color ?? null) }).catch(() => setBad(true)) }, [slug])
  const img = p && (p.images.find((i) => i.color === color) ?? p.images[0])
  return (
    <div className="relative md:grid md:min-h-[32rem] md:grid-cols-2">
      <button type="button" onClick={close} className="absolute top-2 right-2 z-10 grid size-11 place-items-center rounded-full bg-ivory" aria-label="Close quick view"><Icon name="close" /></button>
      <div className="relative aspect-[5/4] bg-beige/60 md:aspect-auto">{img && <Image src={img.url} alt={img.alt} fill sizes="(min-width: 768px) 30rem, 100vw" className={img.cutout ? 'object-contain p-8 mix-blend-multiply' : 'object-cover'} />}</div>
      <div className="p-5 pb-8 md:p-9">
        {bad ? <p>This product could not be loaded. Please try again.</p> : !p ? <p className="text-cocoa">Loading…</p> : (
          <>
            <h2 className="display-3 pr-8">{p.name}</h2>
            <p className="mt-2 text-lg"><Price max={p.max_price} price={p.price} was={p.was_price} /></p>
            <p className="mt-3 mb-6 text-[0.9375rem] text-cocoa max-md:hidden">{p.description}</p>
            <div className="max-md:mt-5"><BuyBox p={p} phone={phone} url={`${location.origin}/product/${p.slug}`} color={color} onColor={setColor} /></div>
            <Link href={`/product/${p.slug}`} onClick={close} className="mt-2 inline-flex min-h-11 items-center text-[0.9375rem]"><span className="link">Full details and photographs</span></Link>
          </>
        )}
      </div>
    </div>
  )
}
