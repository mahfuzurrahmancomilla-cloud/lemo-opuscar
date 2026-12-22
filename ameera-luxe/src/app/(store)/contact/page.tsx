import type { Metadata } from 'next'
import { getSettings } from '@/lib/settings'
import { whatsapp } from '@/lib/format'
export const metadata: Metadata = { title: 'Contact & showroom', description: 'Visit the Ameera Luxe showroom at 43/4 Dholpur, Golapbag, Dhaka, or message us on WhatsApp.', alternates: { canonical: '/contact' } }
export default async function Contact() {
  const { store: s } = await getSettings()
  const row = 'border-t border-espresso/20 py-6 md:grid md:grid-cols-[12rem_1fr]'
  return (
    <div className="wrap pt-10 pb-28 md:pt-20">
      <h1 className="display-2 max-w-3xl">Come and see it, or simply ask</h1>
      <dl className="mt-14 max-w-4xl text-lg">
        <div className={row}><dt className="text-cocoa">Showroom</dt><dd><p>{s.address}</p>{s.hours ? <p className="mt-1 text-cocoa">{s.hours}</p> : <p className="mt-1 text-base text-cocoa">Please message us before you travel, so that someone is there to help you.</p>}<a className="link mt-3 inline-block text-base" target="_blank" rel="noopener" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}`}>Open in Google Maps</a></dd></div>
        <div className={row}><dt className="text-cocoa">WhatsApp</dt><dd><a className="link" target="_blank" rel="noopener" href={whatsapp(s.whatsapp, 'Hello Ameera Luxe')}>{s.whatsapp}</a></dd></div>
        <div className={row}><dt className="text-cocoa">Phone</dt><dd><a className="link" href={`tel:+88${s.phone}`}>{s.phone}</a></dd></div>
        {s.email && <div className={row}><dt className="text-cocoa">Email</dt><dd><a className="link" href={`mailto:${s.email}`}>{s.email}</a></dd></div>}
        <div className={`${row} border-b`}><dt className="text-cocoa">Social</dt><dd className="flex flex-wrap gap-x-8 gap-y-2"><a className="link" target="_blank" rel="noopener" href={s.facebook}>Facebook</a><a className="link" target="_blank" rel="noopener" href={`https://www.instagram.com/${s.instagram}/`}>@{s.instagram}</a></dd></div>
      </dl>
    </div>
  )
}
