import Link from 'next/link'
import { facets, getCategories, listProducts, type Category, type Filters } from '@/lib/catalog'
import { getSettings } from '@/lib/settings'
import { siteUrl, whatsapp } from '@/lib/format'
import { FilterBar } from './filters'
import { Fragrance } from './fragrance'
import { ProductGrid } from './product-card'

export type Query = Record<string, string | string[] | undefined>
const list = (v: string | string[] | undefined) => (v == null ? [] : Array.isArray(v) ? v : [v]).slice(0, 20)
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined
const num = (v: string | string[] | undefined) => { const n = Number(one(v)); return one(v) && Number.isFinite(n) && n >= 0 ? Math.min(n, 1e7) : undefined }
const PER = 24

export async function Listing({ category, query }: { category?: Category; query: Query }) {
  const q = one(query.q)?.slice(0, 80)
  const f: Filters = { category: category?.slug, q, type: list(query.type), color: list(query.color), size: list(query.size), min: num(query.min), max: num(query.max), buyable: !!one(query.buyable), sale: !!one(query.sale), sort: one(query.sort) }
  const page = Math.max(1, Math.min(500, Math.floor(num(query.page) ?? 1)))
  const [{ items, total }, fc, s, cats] = await Promise.all([listProducts(f, PER * page), facets({ category: category?.slug, q }), getSettings(), getCategories()])
  const filtered = !!(f.type?.length || f.color?.length || f.size?.length || f.min != null || f.max != null || f.buyable || f.sale)
  const title = q ? `Results for “${q}”` : (category?.name ?? 'New in')
  const next = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (k === 'page' ? [] : list(v).map((x) => [k, x])))); next.set('page', String(page + 1))
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl() }, { '@type': 'ListItem', position: 2, name: title, item: siteUrl() + (category ? `/shop/${category.slug}` : '/shop') }] }
  const scents = category?.count === 0 && category.slug === 'attar-perfumes'
  return (
    <>
    <div className={`wrap pt-10 md:pt-16 ${scents ? 'pb-6' : 'pb-24'}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <div className="mb-8 md:mb-12"><h1 className="display-2">{title}</h1>{category?.description && <p className="mt-3 max-w-xl text-lg text-cocoa">{category.description}</p>}</div>
      {!q && <nav aria-label="Categories" className="no-bar -mx-5 mb-6 flex gap-6 overflow-x-auto px-5 whitespace-nowrap md:mx-0 md:px-0">{[{ slug: '', name: 'Everything' }, ...cats].map((c) => { const on = (category?.slug ?? '') === c.slug; return <Link key={c.slug} href={c.slug ? `/shop/${c.slug}` : '/shop'} aria-current={on ? 'page' : undefined} className={`min-h-11 border-b py-2.5 text-[0.9375rem] ${on ? 'border-espresso' : 'border-transparent text-cocoa hover:text-espresso'}`}>{c.name}</Link> })}</nav>}
      {scents ? null : category?.count === 0 ? (
        <div className="grid min-h-[40svh] place-content-center border-y border-espresso/15 py-20 text-center"><h2 className="display-3">Our first pieces are being chosen</h2><p className="mx-auto mt-3 max-w-md text-cocoa">Nothing is listed here yet. Tell us what you are looking for and we will let you know when it arrives.</p><a className="btn mx-auto mt-8" target="_blank" rel="noopener" href={whatsapp(s.store.whatsapp, `Hello Ameera Luxe, I am looking for ${category.name}: `)}>Message us on WhatsApp</a></div>
      ) : (
        <>
          <FilterBar facets={fc} total={total} />
          {items.length > 0 && <h2 className="sr-only">Products</h2>}
          {items.length ? <ProductGrid items={items} phone={s.store.whatsapp} eager={2} /> : <div className="py-20 text-center"><h2 className="display-3">Nothing matches {filtered ? 'those filters' : 'that search'}</h2><p className="mt-3 text-cocoa">Try removing one, or look through everything we have.</p><Link href={category && filtered ? `/shop/${category.slug}` : '/shop'} className="btn mt-7">{category && filtered ? `All ${category.name}` : 'See everything'}</Link></div>}
          {items.length < total && <div className="mt-16 text-center"><p className="mb-4 text-sm text-cocoa">Showing {items.length} of {total}</p><Link href={`?${next}`} scroll={false} className="btn btn-line">Show more</Link></div>}
        </>
      )}
    </div>
    {scents && <Fragrance phone={s.store.whatsapp} count={0} />}
    </>
  )
}
