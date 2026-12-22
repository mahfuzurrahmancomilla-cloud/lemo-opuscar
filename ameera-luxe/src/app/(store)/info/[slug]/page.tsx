import type { Metadata } from 'next'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { sql } from '@/lib/db'
import { getSettings } from '@/lib/settings'
import { taka } from '@/lib/format'
import { Prose } from '@/components/prose'
const get = cache(async (slug: string) => (await sql<{ title: string; body: string }[]>`select title, body from pages where slug = ${slug}`)[0])
type P = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> { const { slug } = await params; const p = await get(slug); return p ? { title: p.title, description: p.body.replace(/[#\n{}_]+/g, ' ').slice(0, 155), alternates: { canonical: `/info/${slug}` } } : {} }
export default async function Info({ params }: P) {
  const [p, { delivery: d }] = await Promise.all([params.then((x) => get(x.slug)), getSettings()])
  if (!p) notFound()
  const rates = [`- Inside Dhaka city: ${taka(d.inside_dhaka)}${d.inside_eta ? `, ${d.inside_eta}` : ''}`, `- Everywhere else in Bangladesh: ${taka(d.outside_dhaka)}${d.outside_eta ? `, ${d.outside_eta}` : ''}`, ...(d.free_over != null ? [`- Free on orders of ${taka(d.free_over)} or more`] : [])].join('\n')
  return <article className="wrap grid pt-10 pb-28 md:pt-20 lg:grid-cols-12"><h1 className="display-2 mb-10 lg:col-span-4">{p.title}</h1><div className="max-w-2xl lg:col-span-7 lg:col-start-6"><Prose text={p.body.replace('{{delivery_rates}}', rates)} /></div></article>
}
