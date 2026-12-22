// Usage: npm run admin:create -- 01XXXXXXXXX "Your name"   (password is read from ADMIN_PASSWORD or typed)
import { randomBytes, scryptSync } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { sql } from './_db.mjs'
const [phone, name = 'Store admin'] = process.argv.slice(2)
if (!/^01[3-9]\d{8}$/.test(phone ?? '')) { console.error('Give an 11-digit Bangladeshi mobile number, e.g. 01712345678'); process.exit(1) }
let password = process.env.ADMIN_PASSWORD
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  password = await rl.question('Choose a password (12+ characters): '); rl.close()
}
if (password.length < 12) { console.error('Use at least 12 characters.'); process.exit(1) }
const salt = randomBytes(16)
const hash = `${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`
await sql`insert into users (role, name, phone, password_hash) values ('admin', ${name}, ${phone}, ${hash})
  on conflict (phone) do update set role = 'admin', password_hash = excluded.password_hash`
await sql`delete from sessions where user_id = (select id from users where phone = ${phone})`
console.log('Admin ready. Sign in at /admin with', phone)
await sql.end()
