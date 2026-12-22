'use client'
import { useState } from 'react'
import { taka } from '@/lib/format'

export type Day = { label: string; orders: number; sales: number }
/** One series, one hue. Every bar has a full-height hit area, and the same numbers are in the table below. */
export function SalesChart({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null)
  const peak = Math.max(...days.map((d) => d.sales), 1)
  const step = 10 ** Math.floor(Math.log10(peak)), top = [1, 2, 2.5, 5, 10].map((k) => k * step).find((v) => v >= peak)!
  const every = Math.ceil(days.length / 7)
  return (
    <figure>
      <div className="relative mt-3 grid h-56 grid-cols-[auto_1fr] gap-x-3" onMouseLeave={() => setAt(null)}>
        <div className="flex flex-col justify-between pb-6 text-right text-xs leading-none text-cocoa tabular-nums"><span>{taka(top)}</span><span>{taka(top / 2)}</span><span>0</span></div>
        <div className="relative">
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between *:h-px *:bg-espresso/10" aria-hidden><i /><i /><i className="bg-espresso/40!" /></div>
          <div className="absolute inset-x-0 top-0 bottom-0 flex gap-0.5" role="list" aria-label="Sales by period">
            {days.map((d, i) => (
              <button type="button" role="listitem" key={i} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} aria-label={`${d.label}: ${taka(d.sales)}, ${d.orders} orders`} className="group flex h-full min-w-0 flex-1 cursor-default flex-col outline-none">
                <span className="flex min-h-0 grow items-end justify-center"><span className={`w-full max-w-6 rounded-t-[4px] group-focus-visible:outline-2 group-focus-visible:outline-espresso ${at === i ? 'bg-espresso' : 'bg-[#966a1e]'}`} style={{ height: `${(d.sales / top) * 100}%`, minHeight: d.sales ? 2 : 0 }} /></span>
                <span className="h-6 shrink-0 overflow-visible pt-2 text-center text-xs leading-none whitespace-nowrap text-cocoa">{i % every === 0 && d.label}</span>
              </button>
            ))}
          </div>
          {at !== null && <div role="status" className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 bg-espresso px-3 py-2 text-sm whitespace-nowrap text-ivory" style={{ left: `clamp(4rem, ${((at + 0.5) / days.length) * 100}%, calc(100% - 4rem))` }}><strong className="font-medium">{taka(days[at].sales)}</strong><br />{days[at].label}, {days[at].orders} {days[at].orders === 1 ? 'order' : 'orders'}</div>}
        </div>
      </div>
      <details className="mt-3 text-sm"><summary className="inline-flex min-h-11 items-center underline underline-offset-4">Show as a table</summary><table className="w-full max-w-md"><thead><tr className="text-left text-cocoa"><th className="py-1 font-medium">Period</th><th className="text-right font-medium">Orders</th><th className="text-right font-medium">Sales</th></tr></thead><tbody className="tabular-nums">{days.map((d, i) => <tr key={i} className="border-t border-espresso/10"><td className="py-1">{d.label}</td><td className="text-right">{d.orders}</td><td className="text-right">{taka(d.sales)}</td></tr>)}</tbody></table></details>
    </figure>
  )
}
