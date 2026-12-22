import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { AForm, Area, Check, In, OneImage } from '@/components/admin/ui'
import { saveCategory } from '../../actions'
export const metadata: Metadata = { title: 'Categories' }
type Cat = { id: number; slug: string; name: string; description: string; image: string | null; sort: number; active: boolean; n: number }
const Fields = ({ c }: { c?: Cat }) => <><input type="hidden" name="id" value={c?.id ?? ''} /><div className="grid gap-5 sm:grid-cols-[1fr_8rem]"><In label="Name" name="name" defaultValue={c?.name} /><In label="Position" name="sort" inputMode="numeric" defaultValue={c?.sort ?? ''} /></div><Area label="Description" name="description" rows={2} defaultValue={c?.description} /><OneImage image={c?.image} /><Check label="Show in the shop" name="active" defaultChecked={c?.active ?? true} /></>
export default async function Page() {
  await requireAdmin()
  const cats = await sql<Cat[]>`select c.*, (select count(*)::int from products p where p.category_id = c.id) as n from categories c order by sort, id`
  return (
    <>
      <h1 className="display-3">Categories</h1>
      <ul className="mt-6 max-w-2xl border-t border-espresso/20">{cats.map((c) => <li key={c.id} className="border-b border-espresso/15"><details><summary className="flex min-h-14 items-center justify-between gap-4"><span className="font-medium">{c.name}</span><span className="text-sm text-cocoa">{c.active ? `${c.n} products` : 'Hidden'}</span></summary><div className="pt-3 pb-8"><AForm action={saveCategory}><Fields c={c} /></AForm></div></details></li>)}</ul>
      <section className="mt-12 max-w-2xl"><h2 className="mb-5 text-lg font-medium">Add a category</h2><AForm action={saveCategory} submit="Add category" reset><Fields /></AForm></section>
    </>
  )
}
