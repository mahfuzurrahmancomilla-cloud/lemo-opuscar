'use client'
import Link from 'next/link'
import { CouponBox, Lines, Totals, useQuote, WhatsAppOrder } from './bag-view'
import { Recent } from './product-view'

export function BagPage({ phone }: { phone: string }) {
  const { quote, items, error, retry } = useQuote()
  const blocked = quote?.lines.some((l) => l.problem)
  return (
    <>
      <div className="wrap min-h-[60svh] pt-10 pb-24 md:pt-16">
        <h1 className="display-2 mb-8">Your bag</h1>
        {!items.length ? <div className="border-t border-espresso/20 py-12"><p className="text-lg">Your bag is empty.</p><Link href="/shop" className="btn mt-6">See what is new</Link></div>
          : error ? <div role="alert"><p>We could not load your bag. Please check your connection.</p><button className="btn mt-5" onClick={retry}>Try again</button></div>
          : !quote ? <p className="text-cocoa">Loading your bag…</p>
          : <div className="grid gap-10 lg:grid-cols-12"><div className="border-y border-espresso/20 lg:col-span-7"><Lines quote={quote} /></div>
              <div className="lg:col-span-4 lg:col-start-9"><div className="space-y-6 lg:sticky lg:top-26"><CouponBox quote={quote} /><Totals quote={quote} />{blocked && <p role="alert" className="text-sm text-error">Please update the items marked in your bag before checking out.</p>}<Link href="/checkout" className={`btn w-full ${blocked ? 'pointer-events-none opacity-45' : ''}`}>Check out</Link><WhatsAppOrder quote={quote} phone={phone} className="-mt-3" /></div></div></div>}
      </div>
      <Recent phone={phone} />
    </>
  )
}
