'use client'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Emblem } from './emblem'

/** Draws the emblem while the next page loads, but only if that takes long enough to notice. */
export function RouteLoader() {
  const key = usePathname() + '?' + useSearchParams()
  const [on, setOn] = useState(false)
  useEffect(() => {
    setOn(false)
    let t = 0
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a')
      if (!a || e.defaultPrevented && !a.href || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.origin !== location.origin) return
      if (a.pathname === location.pathname) return
      clearTimeout(t); t = window.setTimeout(() => setOn(true), 260)
    }
    document.addEventListener('click', click)
    return () => { clearTimeout(t); document.removeEventListener('click', click) }
  }, [key])
  useEffect(() => { if (!on) return; const t = setTimeout(() => setOn(false), 12000); return () => clearTimeout(t) }, [on])
  if (!on) return null
  return <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-ivory/90 text-bronze"><Emblem draw className="h-28 w-auto" /><span className="sr-only">Loading the next page</span></div>
}
