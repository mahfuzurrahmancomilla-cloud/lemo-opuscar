'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import type { Card } from '@/lib/catalog'
import { ui } from '@/lib/bag'
import { Price } from './price'

/** One product, every colour, photographed from the same angle: choosing a colour changes the room. */
export function Signature({ p }: { p: Card }) {
  const shades = p.swatches.filter((s) => s.image)
  const [i, setI] = useState(0)
  const s = shades[i]
  return (
    <div className="overflow-x-clip transition-colors duration-700" style={{ background: `color-mix(in oklab, ${s.hex} 26%, var(--color-ivory))` }} data-signature>
      <div className="wrap grid min-h-[min(52rem,100svh)] content-center gap-y-6 py-20 lg:grid-cols-12 lg:py-28">
        <div className="lg:col-span-12">
          <h2 className="display-1 text-[clamp(2.9rem,9.5vw,9rem)]"><span className="block">One line,</span><span className="block lg:text-right">{shades.length} shades</span></h2>
        </div>
        <div className="relative -my-[6vw] aspect-[16/9] lg:col-span-8 lg:col-start-3 lg:-my-[9vw] max-lg:aspect-[5/4]">
          {shades.map((x, k) => (
            <Image key={x.color} src={x.image!} alt={k === i ? `${p.name} in ${x.color}` : ''} aria-hidden={k !== i} fill sizes="(min-width: 1024px) 66vw, 100vw" loading="lazy"
              className={`object-contain mix-blend-multiply transition-[opacity,transform] duration-700 ease-luxe ${k === i ? '' : k < i ? 'translate-x-[-6%] opacity-0' : 'translate-x-[6%] opacity-0'}`} />
          ))}
        </div>
        <div className="flex flex-col gap-6 lg:col-span-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-sm"><h3 className="text-lg font-medium"><Link href={`/product/${p.slug}?color=${encodeURIComponent(s.color)}`} className="hover:underline hover:underline-offset-4">{p.name}</Link></h3><p className="mt-1"><Price max={p.max_price} price={p.price} was={p.was_price} /></p></div>
          <fieldset><legend className="mb-1 lg:text-center" aria-live="polite">{s.color}</legend>
            <div className="-ml-1.5 flex flex-wrap">{shades.map((x, k) => (
              <label key={x.color} className="grid size-11 place-items-center" title={x.color}><input type="radio" name="shade" className="peer sr-only" checked={k === i} onChange={() => setI(k)} aria-label={x.color} /><span className="size-7 rounded-full ring-1 ring-espresso/30 transition peer-checked:scale-125 peer-checked:ring-2 peer-checked:ring-espresso peer-focus-visible:ring-2 peer-focus-visible:ring-bronze" style={{ background: x.hex }} /></label>))}</div>
          </fieldset>
          <button type="button" className="btn" onClick={() => ui.send({ quick: p.slug })}>Choose yours</button>
        </div>
      </div>
    </div>
  )
}
