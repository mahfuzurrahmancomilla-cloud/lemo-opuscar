import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { dateTime, taka } from '@/lib/format'
import { AForm, Go, In } from '@/components/admin/ui'
import { rowAction, saveCoupon, saveOffer } from '../../actions'
export const metadata: Metadata = { title: 'Offers and coupons' }
type Dates = { starts_at: string | null; ends_at: string | null; active: boolean }
const when = (r: Dates) => !r.active ? 'Off' : r.ends_at && new Date(r.ends_at) < new Date() ? `Ended ${dateTime(r.ends_at)}` : r.starts_at && new Date(r.starts_at) > new Date() ? `Starts ${dateTime(r.starts_at)}` : r.ends_at ? `Running until ${dateTime(r.ends_at)}` : 'Running'
const Buttons = ({ table, r, name }: { table: string; r: { id: number; active: boolean }; name: string }) => <span className="flex gap-2"><Go action={rowAction} values={{ table, id: r.id, do: 'toggle' }} label={r.active ? 'Turn off' : 'Turn on'} /><Go action={rowAction} values={{ table, id: r.id, do: 'delete' }} label="Delete" tone="danger" confirm={`Delete ${name}?`} /></span>
const Time = () => <div className="grid gap-5 sm:grid-cols-2"><In label="Starts (optional)" name="starts_at" type="datetime-local" /><In label="Ends (optional)" name="ends_at" type="datetime-local" hint="Bangladesh time" /></div>
export default async function Page() {
  await requireAdmin()
  const [offers, coupons, cats] = await Promise.all([
    sql<(Dates & { id: number; name: string; percent: number; category: string | null })[]>`select o.*, c.name as category from offers o left join categories c on c.id = o.category_id order by o.id desc`,
    sql<(Dates & { id: number; code: string; kind: string; value: number; min_subtotal: number; max_discount: number | null; usage_limit: number | null; used_count: number })[]>`select * from coupons order by id desc`,
    sql<{ id: number; name: string }[]>`select id, name from categories order by sort, id`,
  ])
  const row = 'flex flex-wrap items-center justify-between gap-4 border-b border-espresso/15 py-4'
  return (
    <div className="max-w-3xl">
      <h1 className="display-3">Offers and coupons</h1>
      <section className="mt-8"><h2 className="text-lg font-medium">Offers</h2><p className="text-cocoa">An offer lowers prices for everyone and shows the usual price crossed out. If two apply, the larger one wins.</p>
        <ul className="mt-4 border-t border-espresso/20">{offers.map((o) => <li key={o.id} className={row}><div><p className="font-medium">{o.name}: {o.percent}% off {o.category ?? 'everything'}</p><p className="text-sm text-cocoa">{when(o)}</p></div><Buttons table="offers" r={o} name={o.name} /></li>)}{!offers.length && <li className={row + ' text-cocoa'}>No offers yet.</li>}</ul>
        <details className="mt-4"><summary className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">Add an offer</summary><div className="pt-4"><AForm action={saveOffer} submit="Add offer" reset><In label="Name, only you see this" name="name" /><div className="grid gap-5 sm:grid-cols-2"><In label="Percent off" name="percent" inputMode="numeric" /><label className="block text-[0.9375rem] font-medium">Applies to<select name="category_id" className="field mt-1.5 font-normal"><option value="">The whole shop</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div><Time /></AForm></div></details>
      </section>
      <section className="mt-14"><h2 className="text-lg font-medium">Coupons</h2><p className="text-cocoa">Customers type the code in their bag or at checkout.</p>
        <ul className="mt-4 border-t border-espresso/20">{coupons.map((c) => <li key={c.id} className={row}><div><p className="font-medium">{c.code}: {c.kind === 'percent' ? `${c.value}% off` : c.kind === 'fixed' ? `${taka(c.value)} off` : 'free delivery'}</p><p className="text-sm text-cocoa">{[when(c), c.min_subtotal > 0 && `orders from ${taka(c.min_subtotal)}`, c.max_discount && `at most ${taka(c.max_discount)}`, `used ${c.used_count}${c.usage_limit ? ` of ${c.usage_limit}` : ''} times`].filter(Boolean).join(', ')}</p></div><Buttons table="coupons" r={c} name={c.code} /></li>)}{!coupons.length && <li className={row + ' text-cocoa'}>No coupons yet.</li>}</ul>
        <details className="mt-4"><summary className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">Add a coupon</summary><div className="pt-4"><AForm action={saveCoupon} submit="Add coupon" reset><div className="grid gap-5 sm:grid-cols-3"><In label="Code" name="code" autoCapitalize="characters" /><label className="block text-[0.9375rem] font-medium">Gives<select name="kind" className="field mt-1.5 font-normal"><option value="percent">Percent off</option><option value="fixed">Taka off</option><option value="free_delivery">Free delivery</option></select></label><In label="Amount" name="value" inputMode="numeric" hint="Percent or taka" /></div><div className="grid gap-5 sm:grid-cols-3"><In label="Smallest order" name="min_subtotal" inputMode="numeric" hint="Optional, in taka" /><In label="Largest discount" name="max_discount" inputMode="numeric" hint="Optional, in taka" /><In label="Total uses" name="usage_limit" inputMode="numeric" hint="Optional" /></div><Time /></AForm></div></details>
      </section>
    </div>
  )
}
