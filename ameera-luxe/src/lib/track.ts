'use client'
type Item = { id: string | number; name: string; price: number; qty?: number; category?: string }
declare global { interface Window { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void; __ads?: string } }
const META = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase' } as const

/** Sends one shop event to whichever of Google Analytics, Google Ads and Meta Pixel are switched on. */
export function track(event: keyof typeof META, items: Item[], value: number, orderNumber?: string) {
  window.gtag?.('event', event, { currency: 'BDT', value, transaction_id: orderNumber, items: items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.qty ?? 1, item_category: i.category })) })
  window.fbq?.('track', META[event], { currency: 'BDT', value, content_type: 'product', content_ids: items.map((i) => String(i.id)), num_items: items.reduce((n, i) => n + (i.qty ?? 1), 0) }, orderNumber ? { eventID: orderNumber } : undefined)
  if (event === 'purchase' && window.__ads) window.gtag?.('event', 'conversion', { send_to: window.__ads, currency: 'BDT', value, transaction_id: orderNumber })
}
