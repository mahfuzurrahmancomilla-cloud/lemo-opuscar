'use client'
import { useEffect, useState } from 'react'
import { retryPayment, review, switchToCod, type CheckoutResult } from '@/app/(store)/actions'
import { track } from '@/lib/track'
import { ActionForm } from './forms'

/** Reports a sale once per order, and for online payments only after the gateway confirmed the money. */
export function PurchasePing({ number, total, items }: { number: string; total: number; items: { id: number; name: string; price: number; qty: number }[] }) {
  useEffect(() => {
    const key = `sold-${number}`
    if (localStorage.getItem(key)) return
    let n = 0
    const t = setInterval(() => {
      if (window.gtag || window.fbq) { clearInterval(t); localStorage.setItem(key, '1'); track('purchase', items, total, number) } else if (++n > 40) clearInterval(t)
    }, 250)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [number])
  return null
}

export function PayAgain({ token, cod }: { token: string; cod: boolean }) {
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const run = async (f: (t: string) => Promise<CheckoutResult>) => { setBusy(true); setMsg(''); try { const r = await f(token); if (r.url) { location.assign(r.url); return } setMsg(r.error ?? '') } catch { setMsg('Please check your connection and try again.') } setBusy(false) }
  return <div className="mt-5"><div className="flex flex-wrap gap-3"><button className="btn" disabled={busy} onClick={() => run(retryPayment)}>Pay now</button>{cod && <button className="btn btn-line" disabled={busy} onClick={() => run(switchToCod)}>Pay on delivery instead</button>}</div>{msg && <p role="alert" className="mt-3 text-error">{msg}</p>}</div>
}
export function ReviewForm({ token, item, name }: { token: string; item: number; name: string }) {
  return (
    <details className="mt-2"><summary className="inline-flex min-h-11 items-center underline underline-offset-4">Write a review</summary>
      <div className="max-w-md py-3"><ActionForm action={review} submit="Send review" className="space-y-4">{() => <><input type="hidden" name="token" value={token} /><input type="hidden" name="item" value={item} />
        <fieldset><legend className="mb-1 text-[0.9375rem] font-medium">Your rating of the {name}</legend><div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name="rating" value={n} className="peer sr-only" /><span className="grid size-11 place-items-center border border-espresso/30 peer-checked:bg-espresso peer-checked:text-ivory peer-focus-visible:outline-2 peer-focus-visible:outline-bronze">{n}</span></label>)}</div></fieldset>
        <label className="block text-[0.9375rem] font-medium">What would you tell a friend? (optional)<textarea name="body" rows={3} maxLength={1500} className="field mt-1.5 font-normal" /></label></>}</ActionForm></div>
    </details>
  )
}
