import type { Metadata } from 'next'
import Image from 'next/image'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { AForm, Go, In, OneImage } from '@/components/admin/ui'
import { rowAction, saveBanner } from '../../actions'
export const metadata: Metadata = { title: 'Homepage banners' }
type B = { id: number; title: string; subtitle: string; cta: string; href: string; image: string; width: number; height: number; active: boolean; sort: number }
const Fields = ({ b }: { b?: B }) => <><input type="hidden" name="id" value={b?.id ?? ''} /><OneImage image={b?.image} width={b?.width} height={b?.height} label="Tall photo, at least 1000 pixels wide" /><In label="Headline" name="title" defaultValue={b?.title} maxLength={80} /><In label="Short line" name="subtitle" defaultValue={b?.subtitle} maxLength={160} /><div className="grid gap-5 sm:grid-cols-[1fr_1fr_7rem]"><In label="Link text" name="cta" defaultValue={b?.cta} /><In label="Goes to" name="href" defaultValue={b?.href ?? '/shop'} hint="For example /shop/ladies-bags" /><In label="Position" name="sort" inputMode="numeric" defaultValue={b?.sort ?? ''} /></div></>
export default async function Page() {
  await requireAdmin()
  const rows = await sql<B[]>`select * from banners order by active desc, sort, id`
  return (
    <div className="max-w-3xl">
      <h1 className="display-3">Homepage banners</h1><p className="mt-2 text-cocoa">The first three that are on appear below the opening screen, side by side.</p>
      <ul className="mt-6 border-t border-espresso/20">{rows.map((b) => <li key={b.id} className="border-b border-espresso/15 py-4"><div className="grid grid-cols-[4rem_1fr] items-center gap-4 sm:grid-cols-[4rem_1fr_auto]"><span className="relative aspect-[4/5] bg-beige"><Image src={b.image} alt="" fill sizes="64px" className="object-cover" /></span><div><p className="font-medium">{b.title}</p><p className="text-sm text-cocoa">{b.active ? 'On' : 'Off'}, goes to {b.href}</p></div><span className="flex gap-2 max-sm:col-start-2"><Go action={rowAction} values={{ table: 'banners', id: b.id, do: 'toggle' }} label={b.active ? 'Turn off' : 'Turn on'} /><Go action={rowAction} values={{ table: 'banners', id: b.id, do: 'delete' }} label="Delete" tone="danger" confirm={`Delete “${b.title}”?`} /></span></div><details><summary className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Edit</summary><div className="py-3"><AForm action={saveBanner}><Fields b={b} /></AForm></div></details></li>)}</ul>
      <section className="mt-12"><h2 className="mb-5 text-lg font-medium">Add a banner</h2><AForm action={saveBanner} submit="Add banner" reset><Fields /></AForm></section>
    </div>
  )
}
