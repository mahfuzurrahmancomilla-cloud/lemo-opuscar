'use client'
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type ReactNode } from 'react'

const scenes = {
  emblem: dynamic(() => import('./emblem-scene'), { ssr: false }),
  fragrance: dynamic(() => import('./fragrance-scene'), { ssr: false }),
  model: dynamic(() => import('./model-scene'), { ssr: false }),
}

/** 3D is a bonus, never a requirement: weak phones, data-saver and reduced-motion visitors keep the still picture. */
function capable() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }
  if (new URLSearchParams(location.search).has('no3d')) return false
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || n.connection?.saveData || /2g|3g/.test(n.connection?.effectiveType ?? '')) return false
  if ((n.deviceMemory ?? 8) < 3 || (n.hardwareConcurrency ?? 8) < 4) return false
  try { const c = document.createElement('canvas'); const gl = c.getContext('webgl2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl } catch { return false }
}

export type SceneProps = { active: boolean; lite: boolean; onReady: () => void; onFail: () => void; pick?: string; url?: string }

export function Stage3D({ scene, children, className = '', pick, url }: { scene: keyof typeof scenes; children?: ReactNode; className?: string; pick?: string; url?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  const [active, setActive] = useState(false)
  const [ready, setReady] = useState(false)
  const [lite, setLite] = useState(false)
  useEffect(() => {
    if (!capable()) return
    const small = matchMedia('(max-width: 900px), (pointer: coarse)').matches
    setLite(small)
    let idle = 0, wait = 0
    const begin = () => { idle = (window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300)))(() => setOn(true), { timeout: 2500 }) }
    // On phones the page must be ready to use first; the still picture is already there.
    const start = () => { wait = window.setTimeout(begin, small ? 2500 : 0) }
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      near.disconnect()
      if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true })
    }, { rootMargin: '300px' })
    const see = new IntersectionObserver(([e]) => setActive(e.isIntersecting))
    near.observe(box.current!); see.observe(box.current!)
    return () => { near.disconnect(); see.disconnect(); removeEventListener('load', start); clearTimeout(wait); (window.cancelIdleCallback ?? clearTimeout)(idle) }
  }, [])
  const Scene = scenes[scene]
  return (
    <div ref={box} className={`relative ${className}`} data-3d={ready ? 'ready' : on ? 'loading' : 'still'}>
      <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-0' : ''}`}>{children}</div>
      {on && <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? '' : 'opacity-0'}`}><Scene active={active} lite={lite} pick={pick} url={url} onReady={() => setReady(true)} onFail={() => { setOn(false); setReady(false) }} /></div>}
    </div>
  )
}
