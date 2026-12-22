import { finishSsl } from '@/lib/payments'
import { siteUrl } from '@/lib/format'
/** SSLCommerz posts here from the customer's browser and, separately, server to server (IPN). */
export async function POST(req: Request) {
  const result = new URL(req.url).searchParams.get('r') ?? ''
  const f = await req.formData()
  const get = (k: string) => (typeof f.get(k) === 'string' ? (f.get(k) as string) : null)
  let token: string | null = null
  try { token = await finishSsl(get('tran_id') ?? '', get('val_id'), result) }
  catch (e) { console.error('sslcommerz callback', e); if (result === 'ipn') return new Response('retry', { status: 500 }) }
  if (result === 'ipn') return new Response('ok')
  return Response.redirect(token ? `${siteUrl()}/order/${token}?new=1` : `${siteUrl()}/track`, 303)
}
