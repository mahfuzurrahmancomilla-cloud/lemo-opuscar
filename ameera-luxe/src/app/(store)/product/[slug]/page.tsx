import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { approvedReviews, getProduct, listProducts } from '@/lib/catalog'
import { getSettings } from '@/lib/settings'
import { date, siteUrl, taka } from '@/lib/format'
import { ProductGrid } from '@/components/product-card'
import { ProductView, Recent } from '@/components/product-view'
import { Stars } from '@/components/price'

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ color?: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await getProduct((await params).slug)
  if (!p) return {}
  const description = p.meta_description || `${p.description} ${p.price ? taka(p.price) + '. ' : ''}Delivery throughout Bangladesh.`.slice(0, 300)
  return { title: p.meta_title || p.name, description, alternates: { canonical: `/product/${p.slug}` }, openGraph: { title: p.name, description, images: p.image ? [{ url: p.image.url, width: p.image.width, height: p.image.height, alt: p.image.alt }] : [] }, robots: p.is_placeholder ? { index: false } : undefined }
}
const Fold = ({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) => (
  <details open={open} className="group border-t border-espresso/20 last:border-b"><summary className="flex min-h-14 list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">{title}<span aria-hidden className="relative size-3 before:absolute before:top-1/2 before:h-px before:w-3 before:bg-current after:absolute after:left-1/2 after:h-3 after:w-px after:bg-current group-open:after:hidden" /></summary><div className="space-y-2 pb-6 text-[0.9375rem] text-cocoa">{children}</div></details>
)
export default async function ProductPage({ params, searchParams }: P) {
  const p = await getProduct((await params).slug)
  if (!p) notFound()
  const [s, reviews, same, { color }] = await Promise.all([getSettings(), approvedReviews(p.id, 20), listProducts({ category: p.category_slug, exclude: p.id }, 40), searchParams])
  const related = same.items.sort((a, b) => Number(b.type === p.type) - Number(a.type === p.type) || Math.abs((a.price ?? 0) - (p.price ?? 0)) - Math.abs((b.price ?? 0) - (p.price ?? 0))).slice(0, 4)
  const url = `${siteUrl()}/product/${p.slug}`, d = s.delivery
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description, sku: `AL-${p.id}`, category: p.category, url, image: p.images.slice(0, 6).map((i) => (i.url.startsWith('/') ? siteUrl() + i.url : i.url)), color: p.swatches.map((x) => x.color).join(', ') || undefined,
      ...(p.price != null && !p.is_placeholder && { offers: { '@type': 'Offer', url, priceCurrency: 'BDT', price: p.price, itemCondition: 'https://schema.org/NewCondition', availability: `https://schema.org/${p.sold_out ? 'OutOfStock' : 'InStock'}`, seller: { '@type': 'Organization', name: s.store.name } } }),
      ...(p.reviews > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviews } }) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', siteUrl()], [p.category, `${siteUrl()}/shop/${p.category_slug}`], [p.name, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
  ]
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(p.price == null ? ld.slice(1) : ld).replace(/</g, '\\u003c') }} />
      <nav aria-label="Breadcrumb" className="wrap flex items-center gap-2 py-3 text-sm text-cocoa max-lg:hidden"><Link href="/" className="py-2 hover:underline">Home</Link><span aria-hidden>/</span><Link href={`/shop/${p.category_slug}`} className="py-2 hover:underline">{p.category}</Link><span aria-hidden>/</span><span aria-current="page" className="text-espresso">{p.name}</span></nav>
      <ProductView key={p.id} p={p} phone={s.store.whatsapp} url={url} initial={color}>
        {p.details && <Fold title="Details" open><p className="whitespace-pre-line">{p.details}</p></Fold>}
        <Fold title="Delivery" open={!p.details}><p>Inside Dhaka: {taka(d.inside_dhaka)}{d.inside_eta && `, ${d.inside_eta}`}</p><p>Outside Dhaka: {taka(d.outside_dhaka)}{d.outside_eta && `, ${d.outside_eta}`}</p>{d.free_over != null && <p>Free delivery on orders of {taka(d.free_over)} or more.</p>}<p><Link href="/info/delivery" className="underline underline-offset-4">How delivery works</Link></p></Fold>
        <Fold title="Payment"><p>{s.payments.cod ? 'Pay in cash when your parcel arrives. ' : ''}Other ways to pay are shown at checkout.</p></Fold>
        <Fold title="Returns and exchanges"><p>If your item arrives damaged, faulty or different from the one confirmed, tell us as soon as it arrives.</p><p><Link href="/info/returns" className="underline underline-offset-4">Read the full policy</Link></p></Fold>
        <Fold title="See it in person"><p>{s.store.address}. Message us before you travel and we will have it ready.</p></Fold>
      </ProductView>
      <section id="reviews" className="wrap section" aria-labelledby="r-h"><h2 id="r-h" className="display-3 mb-6">Reviews</h2>
        {reviews.length ? <ul className="grid gap-8 md:grid-cols-2">{reviews.map((r) => <li key={r.id} className="border-t border-espresso/20 pt-5"><Stars value={r.rating} />{r.body && <p className="mt-2">{r.body}</p>}<p className="mt-3 text-sm text-cocoa">{r.name}, verified purchase, {date(r.created_at)}</p></li>)}</ul> : <p className="max-w-xl text-cocoa">No reviews yet. Customers can review this piece once their order has been delivered.</p>}
      </section>
      {related.length > 0 && <section className="wrap pb-20 md:pb-28"><h2 className="display-3 mb-8">You may also like</h2><ProductGrid items={related} phone={s.store.whatsapp} /></section>}
      <Recent slug={p.slug} phone={s.store.whatsapp} />
    </>
  )
}
