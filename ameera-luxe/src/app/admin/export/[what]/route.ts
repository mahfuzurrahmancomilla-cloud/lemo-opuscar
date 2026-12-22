import { requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { dateTime } from '@/lib/format'
/** Quotes every cell and stops spreadsheets from running a customer's text as a formula. */
const cell = (v: unknown) => { const s = v == null ? '' : v instanceof Date ? dateTime(v) : String(v); return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"` }
export async function GET(_: Request, { params }: { params: Promise<{ what: string }> }) {
  await requireAdmin()
  const { what } = await params
  const rows: Record<string, unknown>[] = what === 'subscribers' ? await sql`select email, created_at as signed_up from subscribers order by created_at`
    : what === 'orders' ? await sql`select number, created_at as placed, status, name, phone, district, area, address, notes, (select string_agg(concat_ws(' ', i.qty || 'x', i.name, i.color, i.size), '; ' order by i.id) from order_items i where i.order_id = o.id) as items, subtotal, discount, coupon_code, delivery, total, payment_method, payment_status from orders o order by created_at desc` : []
  if (what !== 'subscribers' && what !== 'orders') return new Response('Not found', { status: 404 })
  const head = rows.length ? Object.keys(rows[0]) : []
  return new Response('\uFEFF' + [head.map(cell).join(','), ...rows.map((r) => head.map((h) => cell(r[h])).join(','))].join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ameera-luxe-${what}.csv"`, 'Cache-Control': 'no-store' } })
}
