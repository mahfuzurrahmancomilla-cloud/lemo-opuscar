'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'
import { taka } from '@/lib/format'
import { Dialog } from './dialog'
import { Icon } from './icons'

type Facets = { types: { value: string; n: number }[]; colors: { value: string; n: number }[]; sizes: string[]; min: number | null; max: number | null }
const DOT: Record<string, string> = { Black: '#1b1a1a', White: '#fff', Grey: '#97969a', Beige: '#dcc8ab', Brown: '#7a4a2c', Red: '#a01c28', Pink: '#e6a5b0', Orange: '#e06a28', Yellow: '#d6b04a', Green: '#3f7350', Blue: '#3f6699', Purple: '#7b5a95' }
const SORT = [['', 'Newest'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['name', 'Name']]

export function FilterBar({ facets: f, total }: { facets: Facets; total: number }) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams()
  const [open, setOpen] = useState(false)
  const [busy, go] = useTransition()
  const push = (edit: (p: URLSearchParams) => void) => { const p = new URLSearchParams(sp); edit(p); p.delete('page'); go(() => router.replace(`${path}${p.size ? '?' + p : ''}`, { scroll: false })) }
  const has = (k: string, v: string) => sp.getAll(k).includes(v)
  const toggle = (k: string, v: string) => push((p) => { const all = p.getAll(k); p.delete(k); (all.includes(v) ? all.filter((x) => x !== v) : [...all, v]).forEach((x) => p.append(k, x)) })
  const chips = ['type', 'color', 'size'].flatMap((k) => sp.getAll(k).map((v) => ({ k, v, label: k === 'size' ? `Size ${v}` : v })))
  if (sp.get('min') || sp.get('max')) chips.push({ k: 'price', v: '', label: `${taka(+(sp.get('min') ?? f.min ?? 0))} to ${sp.get('max') ? taka(+sp.get('max')!) : 'any'}` })
  if (sp.get('buyable')) chips.push({ k: 'buyable', v: '1', label: 'Can order online' })
  const clear = (k: string, v: string) => (k === 'price' ? push((p) => { p.delete('min'); p.delete('max') }) : k === 'buyable' ? push((p) => p.delete(k)) : toggle(k, v))
  const clearAll = () => push((p) => ['type', 'color', 'size', 'min', 'max', 'buyable'].forEach((k) => p.delete(k)))
  const head = 'mb-3 font-serif text-xl'
  return (
    <div className={`mb-8 border-y border-espresso/15 transition-opacity ${busy ? 'opacity-50' : ''}`} aria-busy={busy}>
      <div className="flex min-h-14 items-center justify-between gap-4">
        <button type="button" onClick={() => setOpen(true)} className="-ml-1 flex min-h-11 items-center gap-2 font-medium"><Icon name="filter" />Filter{chips.length > 0 && ` (${chips.length})`}</button>
        <p className="text-sm text-cocoa max-sm:hidden" aria-live="polite">{total} {total === 1 ? 'piece' : 'pieces'}</p>
        <label className="flex items-center gap-2 text-[0.9375rem]"><span className="text-cocoa max-sm:sr-only">Sort by</span><select className="min-h-11 bg-transparent font-medium" value={sp.get('sort') ?? ''} onChange={(e) => push((p) => (e.target.value ? p.set('sort', e.target.value) : p.delete('sort')))}>{SORT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      {chips.length > 0 && <div className="flex flex-wrap items-center gap-2 pb-3">{chips.map((c) => <button key={c.k + c.v} type="button" onClick={() => clear(c.k, c.v)} aria-label={`Remove filter ${c.label}`} className="flex min-h-11 items-center gap-1.5 bg-beige/70 px-3 text-sm hover:bg-beige">{c.label}<Icon name="close" className="size-3.5" /></button>)}<button type="button" onClick={clearAll} className="min-h-11 px-2 text-sm underline underline-offset-4">Clear all</button></div>}
      <Dialog open={open} onClose={() => setOpen(false)} label="Filters" className="drawer-l inset-y-0 left-0 h-dvh w-[min(25rem,94vw)]">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-espresso/15 px-5 py-3"><h2 className="font-serif text-2xl">Filter</h2><button type="button" className="-mr-2 grid size-11 place-items-center" onClick={() => setOpen(false)} aria-label="Close filters"><Icon name="close" /></button></div>
          <div className="grow space-y-8 overflow-y-auto p-5">
            {f.types.length > 1 && <fieldset><legend className={head}>Type</legend>{f.types.map((t) => <label key={t.value} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={has('type', t.value)} onChange={() => toggle('type', t.value)} />{t.value}<span className="text-sm text-cocoa">{t.n}</span></label>)}</fieldset>}
            {f.colors.length > 1 && <fieldset><legend className={head}>Colour</legend><div className="grid grid-cols-2">{f.colors.map((c) => <label key={c.value} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={has('color', c.value)} onChange={() => toggle('color', c.value)} /><span className="size-4 rounded-full ring-1 ring-espresso/25" style={{ background: DOT[c.value] }} />{c.value}</label>)}</div></fieldset>}
            {f.sizes.length > 0 && <fieldset><legend className={head}>Size</legend><div className="flex flex-wrap gap-2">{f.sizes.map((s) => <label key={s}><input type="checkbox" className="peer sr-only" checked={has('size', s)} onChange={() => toggle('size', s)} /><span className="grid h-11 min-w-12 place-items-center border border-espresso/30 px-3 peer-checked:bg-espresso peer-checked:text-ivory peer-focus-visible:outline-2 peer-focus-visible:outline-bronze">{s}</span></label>)}</div></fieldset>}
            {f.max != null && f.min !== f.max && (
              <form key={sp.toString()} onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); push((p) => { for (const k of ['min', 'max']) { const v = String(d.get(k) ?? '').replace(/\D/g, ''); if (v) p.set(k, v); else p.delete(k) } }) }}>
                <fieldset><legend className={head}>Price</legend><div className="flex items-end gap-3"><label className="text-sm">From<input name="min" inputMode="numeric" className="field mt-1" placeholder={String(f.min)} defaultValue={sp.get('min') ?? ''} /></label><label className="text-sm">To<input name="max" inputMode="numeric" className="field mt-1" placeholder={String(f.max)} defaultValue={sp.get('max') ?? ''} /></label><button className="btn btn-line min-h-12 px-4">Set</button></div></fieldset>
              </form>)}
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={!!sp.get('buyable')} onChange={() => push((p) => (p.get('buyable') ? p.delete('buyable') : p.set('buyable', '1')))} />Only pieces I can order online</label>
          </div>
          <div className="border-t border-espresso/15 p-5"><button type="button" className="btn w-full" onClick={() => setOpen(false)}>{busy ? 'Updating…' : `Show ${total} ${total === 1 ? 'piece' : 'pieces'}`}</button></div>
        </div>
      </Dialog>
    </div>
  )
}
