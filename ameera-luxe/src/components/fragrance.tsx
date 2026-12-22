'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { whatsapp } from '@/lib/format'
import { Stage3D } from './three/stage'
import { WhatsAppIcon } from './icons'

const NOTES = {
  perfume: { name: 'Perfume', text: 'A spray scent opens bright, then settles over a few hours. Good for the office and long evenings.' },
  attar: { name: 'Attar', text: 'A concentrated oil, worn on the pulse points. A drop stays close to the skin and unfolds slowly.' },
} as const

export function Fragrance({ phone, count }: { phone: string; count: number }) {
  const [pick, setPick] = useState<keyof typeof NOTES>('perfume')
  return (
    <section className="overflow-hidden bg-espresso text-ivory" aria-labelledby="fragrance">
      <div className="wrap grid items-center gap-y-4 pt-20 pb-16 lg:min-h-[100svh] lg:grid-cols-12 lg:py-0">
        <div className="z-10 lg:col-span-4">
          <h2 id="fragrance" className="display-2">The fragrance experience</h2>
          <div className="mt-8 flex gap-8 border-b border-ivory/20" role="group" aria-label="Choose a bottle">
            {(Object.keys(NOTES) as (keyof typeof NOTES)[]).map((k) => <button key={k} type="button" aria-pressed={pick === k} onClick={() => setPick(k)} className={`-mb-px min-h-12 border-b-2 font-serif text-xl transition-colors ${pick === k ? 'border-gold text-gold' : 'border-transparent text-ivory/75 hover:text-ivory'}`}>{NOTES[k].name}</button>)}
          </div>
          <p className="mt-6 min-h-[6.5rem] max-w-sm text-lg leading-relaxed text-ivory/85" aria-live="polite">{NOTES[pick].text}</p>
        </div>
        <div className="lg:col-span-8">
          <Stage3D scene="fragrance" pick={pick} className="mx-auto aspect-square w-full max-w-[52rem] lg:aspect-[1/0.92]">
            <Image src="/models/fragrance-poster.webp" alt="A square perfume bottle and a round attar bottle, both with gold caps" fill sizes="(min-width: 1024px) 60vw, 100vw" className="object-contain" />
          </Stage3D>
        </div>
        <div className="flex flex-col gap-5 border-t border-ivory/20 pt-6 sm:flex-row sm:items-center sm:justify-between lg:col-span-12 lg:mb-14">
          <p className="max-w-xl text-[0.9375rem] text-ivory/80">{count ? 'Drag to turn the bottles. They are display models, and each scent we sell has its own photographs.' : 'Drag to turn the bottles. They are display models: our first scents are being chosen now and will be listed here with real photographs and prices.'}</p>
          {count ? <Link href="/shop/attar-perfumes" className="btn btn-gold shrink-0">Shop fragrance</Link> : <a className="btn btn-gold shrink-0" href={whatsapp(phone, 'Hello Ameera Luxe, I would like to hear about your attar and perfume. The scents I like are: ')} target="_blank" rel="noopener"><WhatsAppIcon className="size-5" />Tell us what you like</a>}
        </div>
      </div>
    </section>
  )
}
