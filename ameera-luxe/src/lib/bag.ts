'use client'
import { useSyncExternalStore } from 'react'

/** Bag, wishlist and recently viewed live in the browser. Prices never do: the server prices every bag. */
export type BagItem = { variantId: number; qty: number }
type State = { bag: BagItem[]; wish: number[]; recent: string[]; coupon: string }
const EMPTY: State = { bag: [], wish: [], recent: [], coupon: '' }
const KEY = 'ameera-luxe'
let state = EMPTY
let loaded = false
const subs = new Set<() => void>()

function load() {
  if (loaded) return
  loaded = true
  try { state = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch {}
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { state = { ...EMPTY, ...JSON.parse(e.newValue) }; subs.forEach((f) => f()) } })
}
function set(patch: Partial<State>) {
  load()
  state = { ...state, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}
  subs.forEach((f) => f())
}
const subscribe = (f: () => void) => { load(); subs.add(f); queueMicrotask(f); return () => { subs.delete(f) } }
export const useStore = () => useSyncExternalStore(subscribe, () => state, () => EMPTY)

export const bag = {
  add(variantId: number, qty = 1) {
    load()
    const has = state.bag.find((i) => i.variantId === variantId)
    set({ bag: has ? state.bag.map((i) => (i === has ? { ...i, qty: Math.min(20, i.qty + qty) } : i)) : [...state.bag, { variantId, qty }] })
  },
  qty: (variantId: number, qty: number) => set({ bag: state.bag.map((i) => (i.variantId === variantId ? { ...i, qty: Math.max(1, Math.min(20, qty)) } : i)) }),
  remove: (ids: number[]) => set({ bag: state.bag.filter((i) => !ids.includes(i.variantId)) }),
  clear: () => set({ bag: [], coupon: '' }),
  coupon: (coupon: string) => set({ coupon }),
}
export const wish = {
  toggle(id: number) { load(); const on = !state.wish.includes(id); set({ wish: on ? [id, ...state.wish] : state.wish.filter((x) => x !== id) }); return on },
  merge(ids: number[]) { load(); const all = [...new Set([...state.wish, ...ids])]; if (all.length !== state.wish.length) set({ wish: all }); return all },
}
export const seen = (slug: string) => { load(); set({ recent: [slug, ...state.recent.filter((s) => s !== slug)].slice(0, 9) }) }

/** Small event bus so any button can open the bag or a quick view. */
export type UiEvent = { bag?: true; quick?: string; search?: true; say?: string }
export const ui = {
  send: (e: UiEvent) => dispatchEvent(new CustomEvent('al-ui', { detail: e })),
  on(f: (e: UiEvent) => void) { const h = (e: Event) => f((e as CustomEvent).detail); addEventListener('al-ui', h); return () => removeEventListener('al-ui', h) },
}
