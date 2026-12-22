import Link from 'next/link'
import type { Category } from '@/lib/catalog'
import type { Settings } from '@/lib/settings'
import { whatsapp } from '@/lib/format'
import { Logo } from './emblem'

export function Footer({ s, categories }: { s: Settings; categories: Category[] }) {
  const col = 'space-y-1 text-[0.9375rem] [&_a]:inline-flex [&_a]:min-h-9 [&_a]:items-center [&_a]:underline-offset-4 [&_a:hover]:underline'
  const h = 'mb-3 font-serif text-xl'
  const { store } = s
  return (
    <footer className="bg-espresso pb-24 text-ivory md:pb-10">
      <div className="wrap grid gap-12 pt-16 md:grid-cols-12 md:pt-24">
        <div className="md:col-span-4">
          <Logo className="text-gold" />
          <p className="mt-6 max-w-xs font-serif text-2xl leading-snug">{store.tagline}</p>
          <address className="mt-6 space-y-1 text-[0.9375rem] text-ivory/80 not-italic"><p>Showroom</p><p className="text-ivory">{store.address}</p>{store.hours && <p>{store.hours}</p>}<p className="pt-2"><a href={`tel:+88${store.phone}`} className="inline-flex min-h-9 items-center text-ivory hover:underline">{store.phone}</a></p>{store.email && <p><a href={`mailto:${store.email}`} className="text-ivory hover:underline">{store.email}</a></p>}</address>
        </div>
        <nav aria-label="Shop links" className={`${col} md:col-span-3`}><h2 className={h}>Shop</h2><ul><li><Link href="/shop">Everything</Link></li>{categories.map((c) => <li key={c.id}><Link href={`/shop/${c.slug}`}>{c.name}</Link></li>)}</ul></nav>
        <nav aria-label="Customer support" className={`${col} md:col-span-3`}><h2 className={h}>Customer support</h2><ul>
          <li><Link href="/track">Track an order</Link></li><li><Link href="/info/delivery">Delivery information</Link></li><li><Link href="/info/returns">Return & exchange policy</Link></li><li><Link href="/info/privacy">Privacy policy</Link></li><li><Link href="/info/terms">Terms & conditions</Link></li></ul></nav>
        <nav aria-label="About" className={`${col} md:col-span-2`}><h2 className={h}>Ameera Luxe</h2><ul>
          <li><Link href="/info/about">About us</Link></li><li><Link href="/contact">Contact & showroom</Link></li><li><a href={store.facebook} target="_blank" rel="noopener">Facebook</a></li><li><a href={`https://www.instagram.com/${store.instagram}/`} target="_blank" rel="noopener">Instagram</a></li><li><a href={whatsapp(store.whatsapp, 'Hello Ameera Luxe')} target="_blank" rel="noopener">WhatsApp</a></li></ul></nav>
      </div>
      <p className="wrap mt-16 text-sm text-ivory/70">© {new Date().getFullYear()} {store.name}. Prices are in Bangladeshi Taka.</p>
    </footer>
  )
}
