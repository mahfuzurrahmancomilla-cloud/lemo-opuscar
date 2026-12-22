'use client'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from 'react'
import type { FormState } from '@/app/(store)/actions'
import { uploadImage, type Uploaded } from '@/app/admin/actions'

type Act = (s: FormState, f: FormData) => Promise<FormState>

const NAV = [['', 'Overview'], ['orders', 'Orders'], ['products', 'Products'], ['categories', 'Categories'], ['offers', 'Offers & coupons'], ['customers', 'Customers'], ['reviews', 'Reviews'], ['banners', 'Homepage banners'], ['pages', 'Pages'], ['settings', 'Settings']]
export function AdminNav({ badges }: { badges: Record<string, number> }) {
  const path = usePathname()
  const here = useRef<HTMLElement>(null)
  useEffect(() => { const n = here.current, a = n?.querySelector<HTMLElement>('[aria-current]'); if (n && a) n.scrollLeft = a.offsetLeft - 20 }, [path])
  return (
    <nav ref={here} aria-label="Admin" className="no-bar relative flex gap-1 overflow-x-auto max-lg:-mx-5 max-lg:px-5 lg:flex-col">
      {NAV.map(([p, label]) => { const href = p ? `/admin/${p}` : '/admin', on = p ? path.startsWith(href) : path === href; return (
        <Link key={p} href={href} aria-current={on ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center justify-between gap-3 px-3 text-[0.9375rem] ${on ? 'bg-espresso text-ivory' : 'hover:bg-beige/70'}`}>{label}{badges[p] > 0 && <span className={`min-w-6 px-1.5 text-center text-xs leading-5 tabular-nums ${on ? 'bg-ivory text-espresso' : 'bg-gold'}`} aria-label={`${badges[p]} waiting`}>{badges[p]}</span>}</Link>
      ) })}
    </nav>
  )
}

/** Keeps what was typed when something is wrong, and says "Saved" next to the button. */
export function AForm({ action, submit = 'Save', children, className = 'space-y-5', reset, small, tone = 'btn' }: { action: Act; submit?: string; children?: ReactNode | ((s: FormState) => ReactNode); className?: string; reset?: boolean; small?: boolean; tone?: string }) {
  const [state, run, busy] = useActionState(action, null)
  const [n, setN] = useState(0)
  useEffect(() => { if (reset && state?.ok) setN((x) => x + 1) }, [state, reset])
  return (
    <form key={n} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => run(f)) }} className={className}>
      {typeof children === 'function' ? children(state) : children}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><button className={small ? `min-h-11 border px-4 text-sm font-medium disabled:opacity-50 ${tone === 'btn' ? 'border-espresso bg-espresso text-ivory' : tone === 'danger' ? 'border-error/50 text-error hover:border-error' : 'border-espresso/30 hover:border-espresso'}` : `btn ${tone === 'btn' ? '' : tone}`} disabled={busy}>{busy ? 'Saving…' : submit}</button><span aria-live="polite" className="text-sm">{!busy && state?.ok && <span className="text-ok">{state.ok}</span>}{!busy && state?.error && <span role="alert" className="text-error">{state.error}</span>}</span></div>
    </form>
  )
}
/** A one-button form. `confirm` asks first. */
export function Go({ action, values, label, confirm, show, tone = 'line' }: { show?: boolean; action: Act; values: Record<string, string | number>; label: string; confirm?: string; tone?: 'line' | 'danger' | 'btn' }) {
  const [state, run, busy] = useActionState(action, null)
  return <span className="inline-flex flex-wrap items-center gap-2"><button type="button" disabled={busy} onClick={() => { if (confirm && !window.confirm(confirm)) return; const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, String(v)); startTransition(() => run(f)) }} className={`min-h-11 border px-4 text-sm font-medium disabled:opacity-50 ${tone === 'btn' ? 'border-espresso bg-espresso text-ivory' : tone === 'danger' ? 'border-error/50 text-error hover:border-error' : 'border-espresso/30 hover:border-espresso'}`}>{busy ? 'Saving…' : label}</button>{state?.error && <span role="alert" className="text-sm text-error">{state.error}</span>}{show && state?.ok && <span role="status" className="text-sm font-medium">{state.ok}</span>}</span>
}

export function In({ label, name, hint, className = '', ...rest }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className={`block text-[0.9375rem] font-medium ${className}`}>{label}<input name={name} className="field mt-1.5 font-normal" {...rest} />{hint && <span className="mt-1 block text-sm font-normal text-cocoa">{hint}</span>}</label>
}
export function Area({ label, name, hint, ...rest }: { label: string; name: string; hint?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <label className="block text-[0.9375rem] font-medium">{label}<textarea name={name} rows={4} className="field mt-1.5 font-normal" {...rest} />{hint && <span className="mt-1 block text-sm font-normal text-cocoa">{hint}</span>}</label>
}
export function Check({ label, hint, ...rest }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex min-h-11 items-start gap-3 py-1.5 text-[0.9375rem]"><input type="checkbox" className="mt-0.5 size-5 shrink-0" {...rest} /><span>{label}{hint && <span className="block text-sm text-cocoa">{hint}</span>}</span></label>
}

/** Phone photos are 5 to 12 MB. Shrinking them here makes uploads quick and keeps them under hosting limits. */
export async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height))
    if (k === 1 && file.size < 2_000_000) return file
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height)
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9))
    return b ? new File([b], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }) : file
  } catch { return file }
}
export async function sendImage(file: File): Promise<{ image?: Uploaded; error?: string }> {
  const f = new FormData(); f.set('file', await shrink(file))
  try { return await uploadImage(f) } catch { return { error: `${file.name} did not upload. Check your connection and try again.` } }
}
/** One photo, stored in hidden fields of the surrounding form. */
export function OneImage({ image, width, height, label = 'Photo' }: { image?: string | null; width?: number; height?: number; label?: string }) {
  const [img, setImg] = useState(image ? { url: image, width: width ?? 0, height: height ?? 0 } : null)
  const [note, setNote] = useState('')
  return (
    <div>
      <input type="hidden" name="image" value={img?.url ?? ''} /><input type="hidden" name="width" value={img?.width ?? ''} /><input type="hidden" name="height" value={img?.height ?? ''} />
      <span className="block text-[0.9375rem] font-medium">{label}</span>
      <div className="mt-1.5 flex items-center gap-4">
        <span className="relative block h-28 w-22 shrink-0 bg-beige">{img && <Image src={img.url} alt="" fill sizes="88px" className="object-cover" />}</span>
        <label className="inline-flex min-h-11 items-center border border-espresso/30 px-4 text-sm font-medium focus-within:outline-2 focus-within:outline-bronze hover:border-espresso">{img ? 'Change photo' : 'Choose photo'}<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setNote('Uploading…'); const r = await sendImage(f); if (r.image) { setImg(r.image); setNote('Uploaded. Save to use it.') } else setNote(r.error!) }} /></label>
      </div>
      <p aria-live="polite" className="mt-1 text-sm text-cocoa">{note}</p>
    </div>
  )
}
