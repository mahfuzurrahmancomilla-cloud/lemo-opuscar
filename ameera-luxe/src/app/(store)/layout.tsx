import { Suspense, ViewTransition } from 'react'
import { currentUser } from '@/lib/auth'
import { getCategories } from '@/lib/catalog'
import { getSettings } from '@/lib/settings'
import { freeEverywhere } from '@/lib/format'
import { Header } from '@/components/shell'
import { Footer } from '@/components/footer'
import { RouteLoader } from '@/components/route-loader'
import { Tracking } from '@/components/tracking'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const { tracking } = await getSettings()
  return tracking.search_console ? { verification: { google: tracking.search_console } } : {}
}
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [s, categories, user] = await Promise.all([getSettings(), getCategories(), currentUser()])
  return (
    <>
      <a href="#main" className="btn fixed top-2 left-2 z-50 -translate-y-24 focus:translate-y-0">Skip to content</a>
      <Header categories={categories} phone={s.store.whatsapp} store={{ ...s.store, announcement: [freeEverywhere(s.delivery) && 'Free delivery', s.store.announcement].filter(Boolean).join('. ') }} signedIn={!!user} />
      <ViewTransition><main id="main">{children}</main></ViewTransition>
      <Footer s={s} categories={categories} />
      <Suspense><RouteLoader /></Suspense>
      <Tracking t={s.tracking} />
    </>
  )
}
