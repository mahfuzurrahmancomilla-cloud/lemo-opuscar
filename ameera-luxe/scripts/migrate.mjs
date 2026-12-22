import { readdir, readFile } from 'node:fs/promises'
import { sql } from './_db.mjs'
await sql`create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())`
await sql`alter table _migrations enable row level security`
const dir = new URL('../db/migrations/', import.meta.url)
for (const f of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
  if ((await sql`select 1 from _migrations where name = ${f}`).length) continue
  await sql.begin(async (tx) => {
    await tx.unsafe(await readFile(new URL(f, dir), 'utf8'))
    await tx`insert into _migrations (name) values (${f})`
  })
  console.log('applied', f)
}
console.log('database is up to date')
await sql.end()
