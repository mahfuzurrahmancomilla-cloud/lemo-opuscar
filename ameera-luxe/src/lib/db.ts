import 'server-only'
import postgres from 'postgres'

type Sql = ReturnType<typeof postgres>
const g = globalThis as unknown as { __sql?: Sql }

function connect(): Sql {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')
  // prepare:false keeps us compatible with Supabase's transaction pooler.
  return postgres(process.env.DATABASE_URL, { prepare: false, max: 10, idle_timeout: 30, onnotice: () => {} })
}

/** Connects on first use, so `next build` never needs a database. */
export const sql: Sql = new Proxy((() => {}) as unknown as Sql, {
  apply: (_t, _this, args) => ((g.__sql ??= connect()) as unknown as (...a: unknown[]) => unknown)(...args),
  get: (_t, prop) => Reflect.get((g.__sql ??= connect()), prop),
})
