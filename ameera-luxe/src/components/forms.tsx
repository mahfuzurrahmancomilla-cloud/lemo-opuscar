'use client'
import { startTransition, useActionState, type ReactNode } from 'react'
import type { FormState } from '@/app/(store)/actions'
import { subscribe } from '@/app/(store)/actions'

export function Field({ label, name, scope = 'f', error, hint, children, ...rest }: { label: string; name: string; scope?: string; error?: string; hint?: string; children?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  const a = { id: `${scope}-${name}`, name, 'aria-invalid': !!error || undefined, 'aria-describedby': error ? `e-${name}` : hint ? `h-${name}` : undefined }
  return (
    <div>
      <label htmlFor={a.id} className="mb-1.5 block text-[0.9375rem] font-medium">{label}</label>
      {children ?? <input {...a} {...rest} className="field" />}
      {error ? <p id={`e-${name}`} className="mt-1.5 text-sm text-error">{error}</p> : hint ? <p id={`h-${name}`} className="mt-1.5 text-sm text-cocoa">{hint}</p> : null}
    </div>
  )
}
export function ActionForm({ action, submit, children, className = 'space-y-5' }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; children: (s: FormState) => ReactNode; className?: string }) {
  const [state, run, busy] = useActionState(action, null)
  if (state?.ok) return <p role="status" className="border-l-2 border-gold pl-4 text-lg">{state.ok}</p>
  // onSubmit keeps what was typed when there is an error; action covers the moment before the script loads.
  return <form action={run} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => run(f)) }} className={className} noValidate>{children(state)}{state?.error && <p role="alert" className="text-error">{state.error}</p>}<button className="btn w-full" disabled={busy}>{busy ? 'One moment…' : submit}</button></form>
}
export function Newsletter() {
  const [state, run, busy] = useActionState(subscribe, null)
  return state?.ok ? <p role="status" className="display-3">{state.ok}</p> : (
    <form action={run} noValidate>
      <label htmlFor="news" className="text-[0.9375rem]">Your email address</label>
      <div className="mt-2 flex border-b border-espresso focus-within:border-bronze"><input id="news" name="email" type="email" autoComplete="email" placeholder="name@example.com" aria-describedby="news-e" className="h-14 min-w-0 grow bg-transparent text-lg outline-none placeholder:text-cocoa/70" /><button className="min-h-11 shrink-0 pl-4 font-medium" disabled={busy}>{busy ? 'Adding…' : 'Sign up'}</button></div>
      <input name="website" tabIndex={-1} autoComplete="off" className="absolute -left-[9999px]" aria-hidden />
      <p id="news-e" aria-live="polite" className="mt-2 min-h-6 text-sm text-error">{state?.error}</p>
    </form>
  )
}
