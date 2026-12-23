export const taka = (n: number) => '৳' + n.toLocaleString('en-IN')

export const normalisePhone = (raw: string) => {
  const d = raw.replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 0x09e6)).replace(/\D/g, '')
  return d.startsWith('880') ? d.slice(2) : d
}
export const isPhone = (p: string) => /^01[3-9]\d{8}$/.test(p)

export const whatsapp = (number: string, text: string) =>
  `https://wa.me/88${normalisePhone(number)}?text=${encodeURIComponent(text)}`

export const discountPct = (price: number, was: number | null) => (was && was > price ? Math.round((1 - price / was) * 100) : 0)

export const dateTime = (d: Date | string) =>
  new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
export const date = (d: Date | string) =>
  new Date(d).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric' })

/** Server only, and read while running: changing it needs a restart, not a new build. */
export const siteUrl = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')).replace(/\/$/, '')

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export const ORDER_STATUS: Record<string, string> = {
  pending: 'Order received', confirmed: 'Confirmed', packed: 'Packed', shipped: 'With the courier',
  delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned',
}
export const PAYMENT_METHOD: Record<string, string> = {
  cod: 'Cash on delivery', bkash: 'bKash', sslcommerz: 'Card, Nagad or mobile banking',
  bkash_manual: 'bKash Send Money', nagad_manual: 'Nagad Send Money',
}
export const PAYMENT_STATUS: Record<string, string> = {
  unpaid: 'Not paid yet', awaiting_verification: 'Payment being checked', paid: 'Paid', failed: 'Payment not completed', refunded: 'Refunded',
}

type Rates = { inside_dhaka: number; outside_dhaka: number; inside_eta: string; outside_eta: string; free_over?: number | null }
export const freeEverywhere = (d: Pick<Rates, 'inside_dhaka' | 'outside_dhaka'>) => d.inside_dhaka === 0 && d.outside_dhaka === 0
/** The delivery charges in words, from the settings, so every page says the same thing. */
export function deliveryLines(d: Rates): string[] {
  const at = (n: number, eta: string) => (n ? taka(n) : 'Free') + (eta ? `, ${eta}` : '')
  if (freeEverywhere(d) && d.inside_eta === d.outside_eta) return ['Free delivery throughout Bangladesh' + (d.inside_eta ? `, ${d.inside_eta}` : '')]
  return [`Inside Dhaka: ${at(d.inside_dhaka, d.inside_eta)}`, `Outside Dhaka: ${at(d.outside_dhaka, d.outside_eta)}`, ...(d.free_over != null && !freeEverywhere(d) ? [`Free delivery on orders of ${taka(d.free_over)} or more`] : [])]
}

type OrderLine = { name: string; color: string | null; size: string | null; qty: number; price: number }
/** An order written out as a WhatsApp message, for customers who would rather not use the checkout. */
export function whatsappOrder(number: string, lines: OrderLine[], more: string[] = []) {
  const items = lines.map((l, i) => `${i + 1}. ${[l.name, l.color, l.size && `size ${l.size}`].filter(Boolean).join(', ')}\n${l.qty} x ${taka(l.price)} = ${taka(l.price * l.qty)}`)
  return whatsapp(number, ['Hello Ameera Luxe, I would like to order:', items.join('\n'), more.filter(Boolean).join('\n')].filter(Boolean).join('\n\n'))
}
