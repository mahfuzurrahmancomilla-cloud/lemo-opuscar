import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { approvedReviews, bestSellers, getCategories, listProducts } from '@/lib/catalog'
import { getSettings } from '@/lib/settings'
import { sql } from '@/lib/db'
import { siteUrl, taka } from '@/lib/format'
import { instagram } from '@/lib/social'
import { ProductGrid } from '@/components/product-card'
import { Stars } from '@/components/price'
import { Stage3D } from '@/components/three/stage'
import { Signature } from '@/components/signature'
import { Fragrance } from '@/components/fragrance'
import { Newsletter } from '@/components/forms'

export const metadata: Metadata = { alternates: { canonical: '/' } }
type Banner = { id: number; title: string; subtitle: string; cta: string; href: string; image: string }

/* Position of each category in the editorial grid, by order. */
const TILE = ['md:col-span-7 md:aspect-[16/11]', 'md:col-span-5 md:row-span-2 md:aspect-auto', 'md:col-span-4 md:aspect-[4/5]', 'md:col-span-3 md:aspect-auto', 'md:col-span-5 md:aspect-[5/4]', 'md:col-span-7 md:aspect-auto']

export default async function Home() {
  const [s, cats, banners, fresh, sig, best, chosen, reviews, posts] = await Promise.all([
    getSettings(), getCategories(), sql<Banner[]>`select * from banners where active order by sort, id limit 3`,
    listProducts({}, 8), listProducts({ signature: true }, 9), bestSellers(8), listProducts({ featured: true, sort: 'price-desc' }, 8), approvedReviews(undefined, 6), instagram(),
  ])
  const phone = s.store.whatsapp
  const hero = [...sig.items].sort((a, b) => b.swatches.length * Number(!!b.image?.cutout) - a.swatches.length * Number(!!a.image?.cutout)).find((p) => p.image?.cutout && p.swatches.filter((x) => x.image).length >= 4)
  const more = sig.items.filter((p) => p !== hero)
  const favourites = best.length ? best : chosen.items
  const social = posts ?? sig.items.slice(0, 6).filter((p) => p.hover || p.image).map((p) => ({ image: (p.hover ?? p.image)!.url, href: `https://www.instagram.com/${s.store.instagram}/`, alt: p.name }))
  const d = s.delivery
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'ClothingStore', '@id': siteUrl() + '/#store', name: s.store.name, url: siteUrl(), image: siteUrl() + '/brand/share.jpg', telephone: '+88' + s.store.phone, priceRange: '৳', address: { '@type': 'PostalAddress', streetAddress: '43/4 Dholpur, Golapbag', addressLocality: 'Dhaka', addressCountry: 'BD' }, sameAs: [s.store.facebook, `https://www.instagram.com/${s.store.instagram}/`] },
    { '@type': 'WebSite', url: siteUrl(), name: s.store.name, potentialAction: { '@type': 'SearchAction', target: siteUrl() + '/shop?q={query}', 'query-input': 'required name=query' } },
  ] }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />

      {/* 01: introduction */}
      <section className="relative overflow-hidden bg-espresso text-ivory">
        <div className="recede wrap relative grid min-h-svh grid-rows-[1fr_auto] pt-20 pb-10 md:pb-12">
          <Stage3D scene="emblem" className="pointer-events-none absolute! inset-x-0 top-14 mx-auto h-[46svh] md:inset-y-0 md:top-0 md:right-0 md:left-auto md:h-[calc(100%-7.5rem)] md:w-[56%]">
            <Image src="/brand/emblem-3d.webp" alt="" fill priority sizes="(min-width: 768px) 56vw, 100vw" className="object-contain" />
          </Stage3D>
          <h1 className="display-1 relative self-end uppercase mix-blend-normal md:self-center"><span className="rise block">Elegance</span><span className="rise block [animation-delay:90ms] md:pl-[0.9em]">beyond</span><span className="rise block [animation-delay:180ms]">ordinary.</span></h1>
          <div className="relative mt-7 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-md text-lg leading-relaxed text-ivory/85">Discover a world of timeless fashion, exquisite fragrances and refined lifestyle essentials.</p>
            <div className="flex gap-3 max-md:*:flex-1 max-md:*:px-3"><Link href="#collections" className="btn btn-gold">Explore Collections</Link><Link href="#new" className="btn btn-line-light">Discover New Arrivals</Link></div>
          </div>
        </div>
      </section>

      {/* 02: campaign */}
      {banners.length > 0 && (
        <section aria-label="Campaign" className="no-bar flex snap-x snap-mandatory overflow-x-auto bg-espresso md:grid md:auto-cols-fr md:grid-flow-col md:overflow-hidden">
          {banners.map((b, i) => (
            <Link key={b.id} href={b.href} className={`group relative block h-[86svh] max-h-[62rem] w-[86vw] shrink-0 snap-start overflow-hidden text-ivory md:w-auto ${banners.length === 1 ? 'w-full' : ''}`}>
              <Image src={b.image} alt="" fill sizes={banners.length === 1 ? '100vw' : '(min-width: 768px) 34vw, 86vw'} className={`object-cover object-top ${i % 2 ? 'drift-b scale-110' : 'depth'}`} />
              <div className="absolute inset-0 bg-linear-to-t from-espresso/85 via-espresso/10 via-45% to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 md:p-9"><h2 className="display-3 md:text-[2.6rem]">{b.title}</h2>{b.subtitle && <p className="mt-2 max-w-xs text-ivory/90">{b.subtitle}</p>}{b.cta && <span className="link mt-5 inline-block">{b.cta}</span>}</div>
            </Link>
          ))}
        </section>
      )}

      {/* 03: categories */}
      <section id="collections" className="wrap section" aria-labelledby="cat-h">
        <h2 id="cat-h" className="display-2 mb-10 max-w-3xl md:mb-16">Shop by collection</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-12 md:gap-6">
          {cats.map((c, i) => (
            <Link key={c.id} href={`/shop/${c.slug}`} className={`group flex flex-col ${TILE[i % 6].split(' ').filter((x) => !x.includes('aspect')).join(' ')} ${i === 0 ? 'max-md:col-span-2' : i === 5 ? 'max-md:col-span-2' : ''}`}>
              <span className={`unveil relative block grow overflow-hidden bg-beige ${i === 0 || i === 5 ? 'aspect-[4/3]' : 'aspect-[4/5]'} ${TILE[i % 6].split(' ').filter((x) => x.includes('aspect')).join(' ')}`}>
                {c.image && <Image src={c.image} alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className={`transition-transform duration-[1.4s] ease-luxe group-hover:scale-105 ${c.slug === 'attar-perfumes' ? 'object-cover object-left' : 'object-cover object-top'} ${c.slug === 'ladies-bags' ? 'object-center!' : ''}`} />}
              </span>
              <span className="mt-3 flex items-baseline justify-between gap-3"><span className="display-3 text-[clamp(1.25rem,2.1vw,1.9rem)]">{c.name}</span><span className="shrink-0 text-sm text-cocoa max-sm:hidden">{c.count ? `${c.count} pieces` : 'Coming soon'}</span></span>
            </Link>
          ))}
        </div>
      </section>

      {/* 04: new arrivals */}
      <section id="new" className="wrap pb-[clamp(4.5rem,10vw,9rem)]" aria-labelledby="new-h">
        <div className="mb-10 flex items-end justify-between gap-6 border-t border-espresso/20 pt-8 md:mb-14"><h2 id="new-h" className="display-2">New arrivals</h2><Link href="/shop" className="shrink-0 pb-2"><span className="link">See everything</span></Link></div>
        <ProductGrid items={fresh.items} phone={phone} />
      </section>

      {/* 05: signature */}
      <section aria-label="Signature collection">
        {hero && <Signature p={hero} />}
        {more.length > 0 && (
          <div className="bg-beige/50 py-16 md:py-24">
            <h2 className="wrap display-3 mb-8">More from the signature collection</h2>
            <ul className="no-bar flex snap-x scroll-px-[clamp(1.25rem,4vw,4rem)] gap-4 overflow-x-auto px-[clamp(1.25rem,4vw,4rem)] md:gap-6" tabIndex={0} aria-label="Signature pieces, scroll sideways">
              {more.map((p) => (
                <li key={p.id} className="w-[68vw] max-w-[22rem] shrink-0 snap-start"><Link href={`/product/${p.slug}`} className="group block"><span className="relative block aspect-[3/4] overflow-hidden bg-ivory">{p.image && <Image src={(p.image.cutout && p.hover && !p.hover.cutout ? p.hover : p.image).url} alt={p.image.alt} fill sizes="(min-width: 768px) 22rem, 68vw" className={`transition-transform duration-[1.2s] ease-luxe group-hover:scale-105 ${p.image.cutout && !(p.hover && !p.hover.cutout) ? 'object-contain p-8 mix-blend-multiply' : 'object-cover'}`} />}</span><span className="mt-3 flex justify-between gap-3"><span className="font-medium">{p.name}</span><span className="shrink-0 text-cocoa">{p.price == null ? 'On request' : (p.max_price! > p.price ? 'From ' : '') + taka(p.price)}</span></span></Link></li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 06: fragrance */}
      <Fragrance phone={phone} count={cats.find((c) => c.slug === 'attar-perfumes')?.count ?? 0} />

      {/* 07: best sellers, only called that once real orders say so */}
      <section className="wrap section" aria-labelledby="best-h">
        <h2 id="best-h" className="display-2 mb-10 md:mb-14">{best.length ? 'Best sellers' : 'Our own favourites'}</h2>
        <ProductGrid items={favourites} phone={phone} />
      </section>

      {/* 08: why */}
      <section className="bg-beige/60">
        <div className="wrap section grid gap-12 lg:grid-cols-12">
          <h2 className="display-2 lg:col-span-5">Why Ameera Luxe</h2>
          <dl className="lg:col-span-6 lg:col-start-7">
            {[
              ['Carefully selected', 'A focused collection of bags, clothing and shoes, with the colours of each piece shown side by side.'],
              ['A person answers', `Message ${s.store.phone} on WhatsApp for more pictures, sizes or advice before you buy.`],
              ['Easy to order', 'No account needed. Pay in cash when your parcel arrives.'],
              ['Delivered throughout Bangladesh', `${taka(d.inside_dhaka)} inside Dhaka and ${taka(d.outside_dhaka)} outside Dhaka, always shown before you confirm.`],
              ['Clear and secure', 'We confirm every order by phone before we send it, and you can follow each step online.'],
            ].map(([t, x]) => <div key={t} className="reveal border-t border-espresso/20 py-6"><dt className="font-serif text-2xl">{t}</dt><dd className="mt-1.5 max-w-lg text-cocoa">{x}</dd></div>)}
          </dl>
        </div>
      </section>

      {/* 09: reviews */}
      <section className="wrap section" aria-labelledby="rev-h">
        <h2 id="rev-h" className="display-2 mb-8">Customer experiences</h2>
        {reviews.length ? (
          <ul className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">{reviews.map((r) => <li key={r.id} className="border-t border-espresso/20 pt-6"><Stars value={r.rating} />{r.body && <blockquote className="mt-3 font-serif text-xl leading-snug">{r.body}</blockquote>}<p className="mt-4 text-sm text-cocoa">{r.name}, verified purchase of <Link href={`/product/${r.slug}`} className="underline underline-offset-4">{r.product}</Link></p></li>)}</ul>
        ) : (
          <div className="grid gap-6 md:grid-cols-12"><p className="text-xl leading-relaxed md:col-span-7">Only people who have received an order can write a review here, so this space is waiting for the first one. When your parcel is delivered, you will find a review form on your order page.</p></div>
        )}
      </section>

      {/* 10: social */}
      <section className="wrap pb-[clamp(4.5rem,10vw,9rem)]" aria-labelledby="soc-h">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3"><h2 id="soc-h" className="display-3">{posts ? 'Latest on Instagram' : 'Follow along'}</h2><p className="flex gap-6"><a className="link" href={`https://www.instagram.com/${s.store.instagram}/`} target="_blank" rel="noopener">@{s.store.instagram}</a><a className="link" href={s.store.facebook} target="_blank" rel="noopener">Facebook</a></p></div>
        <ul className="grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3">{social.map((p, i) => <li key={i} className={i % 2 ? 'md:pt-10' : ''}><a href={p.href} target="_blank" rel="noopener" aria-label={`${p.alt}, on Instagram`} className="relative block aspect-[4/5] overflow-hidden bg-beige">{posts ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" /> : <Image src={p.image} alt="" fill sizes="(min-width: 768px) 16vw, 33vw" className="object-cover transition-transform duration-[1.2s] ease-luxe hover:scale-105" />}</a></li>)}</ul>
      </section>

      {/* 11: newsletter */}
      <section className="bg-beige" aria-labelledby="news-h">
        <div className="wrap section grid items-end gap-10 lg:grid-cols-12"><div className="lg:col-span-6"><h2 id="news-h" className="display-2">New pieces, before anyone else</h2><p className="mt-4 max-w-md text-cocoa">We write when something new arrives, and only then.</p></div><div className="lg:col-span-5 lg:col-start-8"><Newsletter /></div></div>
      </section>
    </>
  )
}
