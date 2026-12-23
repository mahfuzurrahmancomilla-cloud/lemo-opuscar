import type { Metadata, Viewport } from 'next'
import { bodoni, hanken } from './fonts'
import { siteUrl } from '@/lib/format'
import './globals.css'

export const dynamic = 'force-dynamic'
export const viewport: Viewport = { themeColor: '#d9cdf1', width: 'device-width', initialScale: 1 }
export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(siteUrl()),
  title: { default: 'Ameera Luxe | Bags, three pieces, attar, panjabi and shoes in Bangladesh', template: '%s | Ameera Luxe' },
  description: 'Shop bags, ladies three pieces, attar, panjabi, shoes and accessories from Ameera Luxe in Dhaka. Cash on delivery throughout Bangladesh.',
  openGraph: { siteName: 'Ameera Luxe', type: 'website', locale: 'en_BD', images: [{ url: '/brand/share.jpg', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image' },
})
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-BD" className={`${bodoni.variable} ${hanken.variable}`}><body>{children}</body></html>
}
