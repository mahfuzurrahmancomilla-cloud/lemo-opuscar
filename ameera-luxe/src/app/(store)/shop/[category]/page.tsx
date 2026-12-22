import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCategories } from '@/lib/catalog'
import { Listing, type Query } from '@/components/listing'
type P = { params: Promise<{ category: string }>; searchParams: Promise<Query> }
const find = async (p: P['params']) => { const { category } = await p; return (await getCategories()).find((c) => c.slug === category) }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await find(params)
  return c ? { title: `${c.name} in Bangladesh`, description: `${c.description} Order online from Ameera Luxe with cash on delivery throughout Bangladesh.`, alternates: { canonical: `/shop/${c.slug}` }, openGraph: c.image ? { images: [c.image] } : undefined } : {}
}
export default async function CategoryPage({ params, searchParams }: P) {
  const c = await find(params)
  if (!c) notFound()
  return <Listing category={c} query={await searchParams} />
}
