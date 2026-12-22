import type { MetadataRoute } from 'next'
import { sql } from '@/lib/db'
import { getCategories } from '@/lib/catalog'
import { siteUrl } from '@/lib/format'
export const dynamic = 'force-dynamic'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cats, products, pages] = await Promise.all([getCategories(), sql<{ slug: string; updated_at: Date; img: string | null }[]>`select slug, updated_at, (select url from product_images i where i.product_id = p.id order by sort limit 1) as img from products p where status = 'active' and not is_placeholder`, sql<{ slug: string }[]>`select slug from pages`])
  const u = siteUrl()
  return [
    { url: u, priority: 1 }, { url: `${u}/shop`, priority: 0.9 },
    ...cats.filter((c) => c.count).map((c) => ({ url: `${u}/shop/${c.slug}`, priority: 0.8 })),
    ...products.map((p) => ({ url: `${u}/product/${p.slug}`, lastModified: p.updated_at, priority: 0.7, images: p.img ? [p.img.startsWith('/') ? u + p.img : p.img] : undefined })),
    ...['/contact', '/track', ...pages.map((p) => `/info/${p.slug}`)].map((x) => ({ url: u + x, priority: 0.3 })),
  ]
}
