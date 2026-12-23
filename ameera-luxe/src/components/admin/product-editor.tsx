'use client'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { deleteProduct, saveProduct, uploadModel, type ProductInput } from '@/app/admin/actions'
import { slugify } from '@/lib/format'
import { Check, Go, sendImage } from './ui'

type Img = { url: string; color: string | null; alt: string; width: number; height: number; cutout: boolean }
export type EditVariant = { id: number | null; color: string | null; color_hex: string | null; color_family: string | null; size: string | null; stock: number | null; price: number | null; active: boolean }
export type EditProduct = { id: number; name: string; slug: string; category_id: number; type: string; description: string; details: string; size_note: string; price: number | null; compare_at: number | null; status: 'draft' | 'active' | 'archived'; featured: boolean; signature: boolean; is_placeholder: boolean; model_url: string | null; meta_title: string | null; meta_description: string | null; images: Img[]; variants: EditVariant[] }

const FAMILIES = ['Black', 'White', 'Grey', 'Brown', 'Beige', 'Red', 'Pink', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Gold', 'Silver', 'Multicolour']
type Colour = { key: string; name: string; hex: string; family: string }
type Cell = { id: number | null; stock: string; was: string; price: string; active: boolean }
let seq = 0
let savedId = 0 // the editor reloads with fresh data after saving; this keeps the confirmation on screen
const newKey = () => `k${seq++}`
const NONE = '-'

function unpack(v: EditVariant[]) {
  const colours: Colour[] = [], sizes: string[] = [], cells: Record<string, Cell> = {}
  for (const x of v) {
    let c = colours.find((k) => k.name === x.color)
    if (x.color && !c) { c = { key: newKey(), name: x.color, hex: x.color_hex ?? '#241c18', family: x.color_family ?? '' }; colours.push(c) }
    if (x.size && !sizes.includes(x.size)) sizes.push(x.size)
    const s = x.stock == null ? '' : String(x.stock)
    cells[`${c?.key ?? NONE}|${x.size ?? ''}`] = { id: x.id, stock: s, was: s, price: x.price?.toString() ?? '', active: x.active }
  }
  return { colours, sizes, cells }
}

export function ProductEditor({ product: p, categories, types }: { product: EditProduct | null; categories: { id: number; name: string }[]; types: string[] }) {
  const router = useRouter()
  const [first] = useState(() => unpack(p?.variants ?? []))
  const [colours, setColours] = useState(first.colours)
  const [sizes, setSizes] = useState(first.sizes)
  const [cells, setCells] = useState(first.cells)
  const [images, setImages] = useState<(Img & { ck: string | null })[]>(() => (p?.images ?? []).map((i) => ({ ...i, ck: first.colours.find((c) => c.name === i.color)?.key ?? null })))
  const [f, setF] = useState({ name: p?.name ?? '', slug: p?.slug ?? '', category_id: p?.category_id ?? 0, type: p?.type ?? '', description: p?.description ?? '', details: p?.details ?? '', size_note: p?.size_note ?? '', price: p?.price?.toString() ?? '', compare_at: p?.compare_at?.toString() ?? '', status: p?.status ?? ('draft' as const), featured: p?.featured ?? false, signature: p?.signature ?? false, is_placeholder: p?.is_placeholder ?? false, model_url: p?.model_url ?? null, meta_title: p?.meta_title ?? '', meta_description: p?.meta_description ?? '' })
  const [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok?: string; error?: string; field?: string }>(() => (p && p.id === savedId ? { ok: 'Saved' } : {})), [up, setUp] = useState('')
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((x) => ({ ...x, [k]: v })); setDirty(true); setMsg({}) }
  const touch = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setDirty(true); setMsg({}) }
  const putImages = touch(setImages), putColours = touch(setColours), putSizes = touch(setSizes)
  useEffect(() => { const t = setTimeout(() => { savedId = 0 }, 4000); return () => clearTimeout(t) }, [msg.ok])
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h) }, [dirty])

  const rows = (colours.length ? colours : [null]).flatMap((c) => (sizes.length ? sizes : ['']).map((s) => ({ c, s, k: `${c?.key ?? NONE}|${s}` })))
  const cell = (k: string): Cell => cells[k] ?? { id: null, stock: '', was: '', price: '', active: true }
  const setCell = (k: string, v: Partial<Cell>) => { setCells((x) => ({ ...x, [k]: { ...cell(k), ...v } })); setDirty(true); setMsg({}) }
  const total = rows.reduce<number | null>((n, r) => (cell(r.k).stock === '' || n === null ? null : n + Number(cell(r.k).stock)), 0)

  const save = async () => {
    setBusy(true); setMsg({})
    const input: ProductInput = {
      ...f, id: p?.id ?? null, category_id: Number(f.category_id), slug: f.slug || slugify(f.name),
      images: images.map(({ ck, ...i }) => ({ ...i, color: colours.find((c) => c.key === ck)?.name ?? null })),
      variants: rows.map(({ c, s, k }) => { const v = cell(k); return { id: v.id, color: c?.name ?? null, color_hex: c?.hex ?? null, color_family: c?.family || null, size: s || null, stock: v.stock, stock_was: v.was, price: v.price, active: v.active } }),
    }
    if (colours.some((c) => !c.name.trim())) { setBusy(false); setMsg({ error: 'Give every colour a name.', field: 'variants' }); return }
    try {
      const r = await saveProduct(input)
      if (r.error) setMsg(r); else { savedId = r.id!; setDirty(false); setMsg({ ok: 'Saved' }); if (!p) router.replace(`/admin/products/${r.id}`); else router.refresh() }
    } catch { setMsg({ error: 'Could not reach the shop. Check your connection and save again.' }) }
    setBusy(false)
  }
  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    const list = [...files]; const bad: string[] = []
    for (const [i, file] of list.entries()) {
      setUp(`Uploading ${i + 1} of ${list.length}…`)
      const r = await sendImage(file)
      if (r.image) { const im = r.image; setImages((x) => [...x, { ...im, color: null, ck: null, alt: '' }]); setDirty(true) } else bad.push(r.error!)
    }
    setUp(bad.length ? bad.join(' ') : `${list.length} ${list.length === 1 ? 'photo' : 'photos'} added. Save the product to keep them.`)
  }
  const move = (i: number, to: number) => { const x = [...images]; const [m] = x.splice(i, 1); x.splice(to, 0, m); putImages(x) }
  const text = (k: 'name' | 'type' | 'price' | 'compare_at' | 'size_note' | 'slug' | 'meta_title', label: string, hint?: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-[0.9375rem] font-medium">{label}<input name={k} className="field mt-1.5 font-normal" value={f[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={msg.field === k || undefined} {...more} />{hint && <span className="mt-1 block text-sm font-normal text-cocoa">{hint}</span>}</label>
  )
  const area = (k: 'description' | 'details' | 'meta_description', label: string, rows: number, hint?: string) => (
    <label className="block text-[0.9375rem] font-medium">{label}<textarea name={k} rows={rows} className="field mt-1.5 font-normal" value={f[k]} onChange={(e) => set(k, e.target.value)} />{hint && <span className="mt-1 block text-sm font-normal text-cocoa">{hint}</span>}</label>
  )
  const tool = 'grid size-9 place-items-center border border-espresso/25 bg-white text-sm disabled:opacity-30 enabled:hover:border-espresso'
  return (
    <div className="pb-28">
      <div className="grid gap-x-12 gap-y-12 xl:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-12">
          <section className="space-y-5">
            {text('name', 'Product name')}
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-[0.9375rem] font-medium">Category<select name="category_id" className="field mt-1.5 font-normal" value={f.category_id} onChange={(e) => set('category_id', Number(e.target.value))} aria-invalid={msg.field === 'category_id' || undefined}><option value={0}>Choose one</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              {text('type', 'Type', 'Used as a filter, for example Tote or Loafer.', { list: 'types' })}<datalist id="types">{types.map((t) => <option key={t} value={t} />)}</datalist>
              {text('price', 'Price in taka', 'Leave empty to show “Price on request”.', { inputMode: 'numeric' })}
              {text('compare_at', 'Previous price in taka', 'Only if it was really sold at this price before.', { inputMode: 'numeric' })}
            </div>
            {area('description', 'Description', 5)}
            {area('details', 'Details', 4, 'One fact per line: material, measurements, what is included.')}
          </section>

          <section>
            <h2 className="display-3">Photos</h2>
            <p className="mt-1 text-cocoa">The first photo is the main one. Link photos to a colour so they change when a customer picks it.</p>
            {images.length > 0 && <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{images.map((im, i) => (
              <li key={im.url + i} data-photo>
                <span className="relative block aspect-[4/5] bg-beige/60"><Image src={im.url} alt={im.alt} fill sizes="220px" className={im.cutout ? 'object-contain p-3 mix-blend-multiply' : 'object-cover'} />{i === 0 && <span className="absolute top-2 left-2 bg-ivory px-2 py-0.5 text-xs">Main</span>}</span>
                <div className="mt-2 flex gap-1"><button type="button" className={tool} disabled={!i} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} earlier`}>←</button><button type="button" className={tool} disabled={i === images.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move photo ${i + 1} later`}>→</button><button type="button" className={`${tool} ml-auto text-error`} onClick={() => putImages(images.filter((_, k) => k !== i))} aria-label={`Remove photo ${i + 1}`}>✕</button></div>
                {colours.length > 0 && <select aria-label={`Colour shown in photo ${i + 1}`} className="field mt-1 min-h-10 py-1 text-sm" value={im.ck ?? ''} onChange={(e) => putImages(images.map((x, k) => (k === i ? { ...x, ck: e.target.value || null } : x)))}><option value="">All colours</option>{colours.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</select>}
                <input aria-label={`Description of photo ${i + 1}`} placeholder="Describe the photo" className="field mt-1 min-h-10 py-1 text-sm" value={im.alt} onChange={(e) => putImages(images.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)))} />
              </li>
            ))}</ul>}
            <label className="mt-5 inline-flex min-h-12 items-center border border-espresso/40 px-6 font-medium focus-within:outline-2 focus-within:outline-bronze hover:border-espresso">Add photos<input type="file" multiple accept="image/*" className="sr-only" data-upload onChange={(e) => { const l = e.target.files; void upload(l).then(() => { e.target.value = '' }) }} /></label>
            <p aria-live="polite" className="mt-2 text-sm text-cocoa">{up}</p>
          </section>

          <section>
            <h2 className="display-3">Colours, sizes and stock</h2>
            <ul className="mt-5 space-y-3">{colours.map((c, i) => (
              <li key={c.key} className="grid grid-cols-[3rem_1fr_auto] items-center gap-2 sm:grid-cols-[3rem_1fr_11rem_auto]">
                <input type="color" aria-label={`Shade of colour ${i + 1}`} value={c.hex} onChange={(e) => putColours(colours.map((x) => (x.key === c.key ? { ...x, hex: e.target.value } : x)))} className="h-12 w-12 cursor-pointer border border-espresso/25 bg-white p-1" />
                <input aria-label={`Name of colour ${i + 1}`} placeholder="Colour name" className="field" value={c.name} onChange={(e) => putColours(colours.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))} />
                <select aria-label={`Filter group for colour ${i + 1}`} className="field max-sm:col-start-2" value={c.family} onChange={(e) => putColours(colours.map((x) => (x.key === c.key ? { ...x, family: e.target.value } : x)))}><option value="">Filter group</option>{[...new Set([...FAMILIES, c.family].filter(Boolean))].map((x) => <option key={x}>{x}</option>)}</select>
                <button type="button" className="min-h-11 px-3 text-sm text-error underline underline-offset-4 max-sm:col-start-3 max-sm:row-start-1" onClick={() => { putColours(colours.filter((x) => x.key !== c.key)); setImages(images.map((x) => (x.ck === c.key ? { ...x, ck: null } : x))) }}>Remove</button>
              </li>
            ))}</ul>
            <button type="button" className="mt-3 min-h-11 border border-espresso/30 px-4 text-sm font-medium hover:border-espresso" onClick={() => putColours([...colours, { key: newKey(), name: '', hex: '#241c18', family: '' }])}>Add a colour</button>
            <div className="mt-6"><SizeInput sizes={sizes} onChange={putSizes} /></div>
            <div className="mt-6 max-w-2xl">{text('size_note', 'Size note', 'Shown beside the size choice, for example how the shoe fits.')}</div>
            <div className="mt-6 overflow-x-auto"><table className="w-full max-w-2xl text-[0.9375rem]"><caption className="pb-2 text-left text-cocoa">Leave stock empty if you do not count it. Customers can then order, and you confirm by phone. Fill in “Own price” only for options that cost more or less than the main price.</caption>
              <thead><tr className="border-b border-espresso/25 text-left"><th className="py-2 font-medium">Option</th><th className="py-2 font-medium">In stock</th><th className="py-2 font-medium">Own price</th><th className="py-2 font-medium">On sale</th></tr></thead>
              <tbody>{rows.map(({ c, s, k }) => { const label = [c && (c.name || 'New colour'), s && `size ${s}`].filter(Boolean).join(', ') || 'One option'; return <tr key={k} className="border-b border-espresso/10"><td className="py-1.5 pr-3">{label}</td><td className="py-1.5"><input aria-label={`Stock of ${label}`} inputMode="numeric" placeholder="Not counted" className="field min-h-11 w-32 py-1" value={cell(k).stock} onChange={(e) => setCell(k, { stock: e.target.value.replace(/\D/g, '') })} /></td><td className="py-1.5 pr-3"><input aria-label={`Own price of ${label}`} inputMode="numeric" placeholder={f.price || 'Main price'} className="field min-h-11 w-28 py-1" value={cell(k).price} onChange={(e) => setCell(k, { price: e.target.value.replace(/\D/g, '') })} /></td><td><input type="checkbox" aria-label={`${label} is on sale`} className="size-5" checked={cell(k).active} onChange={(e) => setCell(k, { active: e.target.checked })} /></td></tr> })}</tbody></table></div>
            {total !== null && <p className="mt-2 text-sm text-cocoa">{total} in stock altogether</p>}
          </section>
        </div>

        <aside className="space-y-10">
          <section className="space-y-2">
            <label className="block text-[0.9375rem] font-medium">Visibility<select name="status" className="field mt-1.5 font-normal" value={f.status} onChange={(e) => set('status', e.target.value as typeof f.status)}><option value="draft">Draft, hidden</option><option value="active">Active, in the shop</option><option value="archived">Archived, hidden</option></select></label>
            <Check label="Favourite" hint="Shown under favourites on the homepage." checked={f.featured} onChange={(e) => set('featured', e.target.checked)} />
            <Check label="Signature collection" hint="Shown in the signature section." checked={f.signature} onChange={(e) => set('signature', e.target.checked)} />
            <Check label="Sample item" hint="Labels it clearly as a placeholder." checked={f.is_placeholder} onChange={(e) => set('is_placeholder', e.target.checked)} />
          </section>
          <section><h2 className="font-medium">3D model</h2><p className="mt-1 text-sm text-cocoa">Optional .glb file, up to 4 MB. Customers can turn it on the product page.</p>
            <p className="mt-2 text-sm">{f.model_url ? 'A model is attached.' : 'No model yet.'}</p>
            <div className="mt-2 flex gap-2"><label className="inline-flex min-h-11 items-center border border-espresso/30 px-4 text-sm font-medium hover:border-espresso">{f.model_url ? 'Replace' : 'Add model'}<input type="file" accept=".glb" className="sr-only" onChange={async (e) => { const x = e.target.files?.[0]; e.target.value = ''; if (!x) return; const d = new FormData(); d.set('file', x); const r = await uploadModel(d).catch(() => ({ error: 'The model did not upload. Try a smaller file.' } as { url?: string; error?: string })); if (r.url) set('model_url', r.url); else setMsg({ error: r.error }) }} /></label>{f.model_url && <button type="button" className="min-h-11 px-3 text-sm text-error underline underline-offset-4" onClick={() => set('model_url', null)}>Remove</button>}</div></section>
          <details><summary className="flex min-h-11 items-center font-medium underline underline-offset-4">Search engine settings</summary><div className="space-y-5 pt-3">{text('slug', 'Web address', 'Changing this breaks links people already saved.')}{text('meta_title', 'Search title')}{area('meta_description', 'Search description', 3)}</div></details>
          {p && <Go action={deleteProduct} values={{ id: p.id }} label="Delete product" tone="danger" confirm={`Delete ${p.name}? This cannot be undone.`} />}
        </aside>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-espresso/15 bg-ivory"><div className="wrap flex min-h-18 items-center justify-end gap-5 py-2"><span aria-live="polite" className="text-sm">{msg.error ? <span role="alert" className="text-error">{msg.error}</span> : msg.ok ? <span className="text-ok">{msg.ok}</span> : dirty ? 'Unsaved changes' : ''}</span>{p && p.status === 'active' && <a href={`/product/${p.slug}`} target="_blank" className="text-sm underline underline-offset-4 max-sm:hidden">View in shop</a>}<button type="button" className="btn" disabled={busy || !!up.startsWith('Uploading')} onClick={save}>{busy ? 'Saving…' : 'Save product'}</button></div></div>
    </div>
  )
}

function SizeInput({ sizes, onChange }: { sizes: string[]; onChange: (s: string[]) => void }) {
  const [v, setV] = useState(sizes.join(', '))
  return <label className="block max-w-2xl text-[0.9375rem] font-medium">Sizes<input name="sizes" className="field mt-1.5 font-normal" placeholder="S, M, L, XL" value={v} onChange={(e) => { setV(e.target.value); onChange([...new Set(e.target.value.split(/[,،]/).map((x) => x.trim()).filter(Boolean))]) }} /><span className="mt-1 block text-sm font-normal text-cocoa">Separate with commas. Leave empty if there is only one size.</span></label>
}
