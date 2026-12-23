// Writes db/setup.sql: the whole starting database as one file to paste into Supabase's SQL editor.
// Run after changing a migration or the catalogue, on a scratch database whose name ends in "_test":
//   DATABASE_URL=postgres://.../ameera_test node scripts/setup-file.mjs     (it is wiped)
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import postgres from 'postgres'
const url = process.env.DATABASE_URL
if (!url || !new URL(url).pathname.endsWith('_test')) { console.error('Set DATABASE_URL to a database whose name ends in "_test". It is wiped.'); process.exit(1) }
const sql = postgres(url, { onnotice: () => {} }); await sql.unsafe('drop schema public cascade; create schema public'); await sql.end()
for (const s of ['migrate', 'seed']) execFileSync('node', [`scripts/${s}.mjs`], { env: process.env, stdio: 'inherit' })
const dir = 'db/migrations/', files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
const data = execFileSync('pg_dump', ['--data-only', '--inserts', '--rows-per-insert=50', '--no-owner', '--schema=public', url], { encoding: 'utf8', maxBuffer: 1e8 })
  .split('\n').filter((l) => !/^(\\|SET |SELECT pg_catalog\.set_config|--)/.test(l)).join('\n').replace(/\n{2,}/g, '\n')
writeFileSync('db/setup.sql', `-- Ameera Luxe: the complete starting database. Paste all of it into Supabase > SQL Editor and press Run, once.
-- It runs as one step: if anything fails, nothing is changed. Made by scripts/setup-file.mjs.
begin;
create table _migrations (name text primary key, applied_at timestamptz not null default now());
alter table _migrations enable row level security;
${files.map((f) => `\n-- ${f}\n${readFileSync(dir + f, 'utf8')}`).join('')}
-- starting catalogue, pages and settings
${data.trim()}
commit;
`)
console.log('wrote db/setup.sql')
