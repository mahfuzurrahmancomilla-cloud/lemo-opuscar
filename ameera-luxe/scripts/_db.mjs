import postgres from 'postgres'
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.'); process.exit(1) }
export const sql = postgres(process.env.DATABASE_URL, { prepare: false, onnotice: () => {} })
