import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { date } from '@/lib/format'
import { AForm, Area, In } from '@/components/admin/ui'
import { savePage } from '../../actions'
export const metadata: Metadata = { title: 'Pages' }
export default async function Page() {
  await requireAdmin()
  const rows = await sql<{ slug: string; title: string; body: string; updated_at: string }[]>`select * from pages order by title`
  return (
    <div className="max-w-3xl">
      <h1 className="display-3">Pages</h1><p className="mt-2 text-cocoa">Start a line with “## ” for a heading and “- ” for a list. Leave an empty line between paragraphs. {'{{delivery_rates}}'} shows your current delivery charges.</p>
      <ul className="mt-6 border-t border-espresso/20">{rows.map((p) => <li key={p.slug} className="border-b border-espresso/15"><details><summary className="flex min-h-14 items-center justify-between gap-4"><span className="font-medium">{p.title}</span><span className="text-sm text-cocoa">Updated {date(p.updated_at)}</span></summary><div className="pt-2 pb-8"><AForm action={savePage}><input type="hidden" name="slug" value={p.slug} /><In label="Title" name="title" defaultValue={p.title} /><Area label="Text" name="body" rows={18} defaultValue={p.body} /></AForm><a href={`/info/${p.slug}`} target="_blank" className="mt-4 inline-block text-sm underline underline-offset-4">View page</a></div></details></li>)}</ul>
    </div>
  )
}
