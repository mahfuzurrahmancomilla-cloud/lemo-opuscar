import { discountPct, taka } from '@/lib/format'
export function Price({ price, was, max, className = '' }: { price: number | null; was?: number | null; max?: number | null; className?: string }) {
  if (price == null) return <span className={`text-cocoa ${className}`}>Price on request</span>
  const off = discountPct(price, was ?? null)
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 tabular-nums ${className}`}>
      <span>{max != null && max > price && 'From '}{taka(price)}</span>
      {off > 0 && <><s className="text-[0.88em] text-cocoa"><span className="sr-only">Before: </span>{taka(was!)}</s><span className="text-[0.88em] text-error">{off}% less</span></>}
    </span>
  )
}
export function Stars({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex ${className}`} role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 20 20" className="size-4" aria-hidden><path d="m10 2 2.400 5 5.600.7-4.100 3.800 1.100 5.500L10 14.300 5 17l1.100-5.500L2 7.700 7.600 7 10 2Z" fill={i <= Math.round(value) ? 'var(--color-bronze)' : 'none'} stroke="var(--color-bronze)" /></svg>)}
    </span>
  )
}
