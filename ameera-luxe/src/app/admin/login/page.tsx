import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentUser } from '@/lib/auth'
import { Logo } from '@/components/emblem'
import { LoginForm } from '@/components/account-forms'
export const metadata: Metadata = { title: 'Admin sign in', robots: { index: false } }
export default async function Page() {
  if ((await currentUser())?.role === 'admin') redirect('/admin')
  return <main className="grid min-h-svh place-items-center bg-beige/40 px-5 py-16"><div className="w-full max-w-sm"><Logo /><h1 className="display-3 mt-10 mb-6">Shop admin</h1><LoginForm admin /></div></main>
}
