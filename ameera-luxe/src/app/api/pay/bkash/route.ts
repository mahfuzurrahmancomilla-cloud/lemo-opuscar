import { finishBkash } from '@/lib/payments'
import { siteUrl } from '@/lib/format'
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  let token: string | null = null, err = ''
  try { token = await finishBkash(q.get('paymentID') ?? '', q.get('status') ?? '') } catch (e) { console.error('bkash callback', e); err = '&pay=error' }
  return Response.redirect(token ? `${siteUrl()}/order/${token}?new=1${err}` : `${siteUrl()}/track`, 303)
}
