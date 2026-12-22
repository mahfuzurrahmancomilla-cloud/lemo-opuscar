import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { sql } from './db'
import { siteUrl } from './format'

const COOKIE = 'al_session'
const DAYS = 30
const kdf = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>
const sha = (s: string) => createHash('sha256').update(s).digest('hex')

export type User = { id: number; role: 'customer' | 'admin'; name: string; phone: string; email: string | null }

export async function hashPassword(pw: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await kdf(pw, salt, 64)).toString('hex')}`
}
export async function verifyPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(':')
  const a = await kdf(pw, Buffer.from(salt, 'hex'), 64)
  return timingSafeEqual(a, Buffer.from(hash, 'hex'))
}

export async function startSession(userId: number, role: User['role']) {
  const token = randomBytes(32).toString('base64url')
  const days = role === 'admin' ? 1 : DAYS
  const expires = new Date(Date.now() + days * 864e5)
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${sha(token)}, ${userId}, ${expires})`
  await sql`delete from sessions where expires_at < now()`
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: siteUrl().startsWith('https'), path: '/', expires })
}
export async function endSession() {
  const jar = await cookies()
  const t = jar.get(COOKIE)?.value
  if (t) await sql`delete from sessions where token_hash = ${sha(t)}`
  jar.delete(COOKIE)
}

export const currentUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(COOKIE)?.value
  if (!t) return null
  const [u] = await sql<User[]>`select u.id, u.role, u.name, u.phone, u.email from sessions s join users u on u.id = s.user_id where s.token_hash = ${sha(t)} and s.expires_at > now()`
  return u ?? null
})

/** Call at the top of every admin page AND every admin action. */
export async function requireAdmin(): Promise<User> {
  const u = await currentUser()
  if (u?.role !== 'admin') redirect('/admin/login')
  return u
}

export async function clientIp() {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || 'local'
}

/** Returns false once `max` calls were made inside the window. */
export async function allow(key: string, max: number, windowSeconds: number) {
  const [r] = await sql<{ count: number }[]>`insert into rate_limits (key, count, reset_at) values (${key}, 1, now() + ${windowSeconds + ' seconds'}::interval)
    on conflict (key) do update set count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end returning count`
  return r.count <= max
}
