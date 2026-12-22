import 'server-only'
import { cache } from 'react'
import { sql } from './db'

export type Settings = {
  store: { name: string; tagline: string; phone: string; whatsapp: string; email: string; address: string; hours: string; facebook: string; instagram: string; announcement: string }
  delivery: { inside_dhaka: number; outside_dhaka: number; inside_eta: string; outside_eta: string; free_over: number | null; confirmed: boolean }
  payments: { cod: boolean; bkash_number: string; nagad_number: string }
  tracking: { ga4: string; google_ads: string; google_ads_label: string; meta_pixel: string; search_console: string }
  checklist: { policies: boolean; rights: boolean }
}

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await sql<{ key: string; value: unknown }[]>`select key, value from settings`
  if (!rows.length) throw new Error('The database has no settings yet. Run: npm run db:migrate && npm run db:seed')
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Settings
})

export type PayMethod = 'cod' | 'bkash' | 'sslcommerz' | 'bkash_manual' | 'nagad_manual'
export const bkashReady = () => !!(process.env.BKASH_APP_KEY && process.env.BKASH_APP_SECRET && process.env.BKASH_USERNAME && process.env.BKASH_PASSWORD)
export const sslczReady = () => !!(process.env.SSLCZ_STORE_ID && process.env.SSLCZ_STORE_PASSWORD)

/** Only methods that can really take money are ever offered. */
export function payMethods(s: Settings) {
  const m: { id: PayMethod; label: string; note: string; number?: string }[] = []
  if (s.payments.cod) m.push({ id: 'cod', label: 'Cash on delivery', note: 'Pay the courier when your parcel arrives.' })
  if (bkashReady()) m.push({ id: 'bkash', label: 'bKash', note: 'You will pay on bKash’s own secure page.' })
  else if (s.payments.bkash_number) m.push({ id: 'bkash_manual', label: 'bKash Send Money', note: 'Send the total, then enter your transaction ID.', number: s.payments.bkash_number })
  if (s.payments.nagad_number) m.push({ id: 'nagad_manual', label: 'Nagad Send Money', note: 'Send the total, then enter your transaction ID.', number: s.payments.nagad_number })
  if (sslczReady()) m.push({ id: 'sslcommerz', label: 'Card, Nagad or mobile banking', note: 'You will pay on SSLCommerz’s secure page.' })
  return m
}
