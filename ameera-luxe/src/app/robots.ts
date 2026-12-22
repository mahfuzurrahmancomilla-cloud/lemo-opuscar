import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/format'
export const dynamic = 'force-dynamic'
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/account', '/bag', '/checkout', '/order/', '/wishlist'] }, sitemap: `${siteUrl()}/sitemap.xml` } }
