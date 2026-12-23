import 'server-only'
import { cache } from 'react'
import { sql } from './db'

export type Img = { url: string; color: string | null; alt: string; width: number; height: number; cutout: boolean }
export type Swatch = { color: string; hex: string; image: string | null; soldOut: boolean }
export type Card = {
  id: number; slug: string; name: string; type: string; category: string; category_slug: string
  price: number | null; was_price: number | null; max_price: number | null; is_placeholder: boolean
  image: Img | null; hover: Img | null; swatches: Swatch[]
  sold_out: boolean; one_variant: number | null; rating: number | null; reviews: number
}
export type Variant = { id: number; color: string | null; color_hex: string | null; size: string | null; stock: number | null; price: number | null; was_price: number | null }
export type Product = Card & {
  description: string; details: string; size_note: string; model_url: string | null; meta_title: string | null; meta_description: string | null
  images: Img[]; variants: Variant[]
}
export type Category = { id: number; slug: string; name: string; description: string; image: string | null; count: number }

const imgJson = sql0`json_build_object('url', i.url, 'color', i.color, 'alt', i.alt, 'width', i.width, 'height', i.height, 'cutout', i.cutout)`
function sql0(s: TemplateStringsArray) { return s[0] }

const cardColumns = `
  p.id, p.slug, p.name, p.type, c.name as category, c.slug as category_slug, pp.price, pp.was_price, pp.max_price, p.is_placeholder,
  (select ${imgJson} from product_images i where i.product_id = p.id order by i.sort limit 1) as image,
  (select ${imgJson} from product_images i where i.product_id = p.id and i.color is not distinct from
     (select color from product_images f where f.product_id = p.id order by sort limit 1) order by i.sort offset 1 limit 1) as hover,
  coalesce((select json_agg(json_build_object('color', s.color, 'hex', s.hex, 'soldOut', s.so,
       'image', (select i.url from product_images i where i.product_id = p.id and i.color = s.color order by i.sort limit 1)) order by s.srt)
     from (select color, min(color_hex) as hex, min(sort) as srt, bool_and(stock is not distinct from 0) as so from variants
           where product_id = p.id and active and color is not null group by color) s), '[]') as swatches,
  coalesce((select bool_and(v.stock is not distinct from 0) from variants v where v.product_id = p.id and v.active), true) as sold_out,
  (select case when count(*) = 1 then min(v.id) end from variants v where v.product_id = p.id and v.active) as one_variant,
  (select round(avg(rating), 1)::float from reviews r where r.product_id = p.id and r.status = 'approved') as rating,
  (select count(*)::int from reviews r where r.product_id = p.id and r.status = 'approved') as reviews`
const cardFrom = `from products p join categories c on c.id = p.category_id and c.active join product_prices pp on pp.product_id = p.id`

export type Filters = { category?: string; type?: string[]; color?: string[]; size?: string[]; min?: number; max?: number; buyable?: boolean; q?: string; sort?: string; sale?: boolean; ids?: number[]; featured?: boolean; signature?: boolean; exclude?: number }

const ORDER: Record<string, string> = {
  new: 'p.created_at desc, p.id',
  'price-asc': 'pp.price asc nulls last, p.id',
  'price-desc': 'pp.price desc nulls last, p.id',
  name: 'p.name',
}

function where(f: Filters) {
  const cond = [sql`p.status = 'active'`]
  if (f.category) cond.push(sql`c.slug = ${f.category}`)
  if (f.type?.length) cond.push(sql`p.type in ${sql(f.type)}`)
  if (f.color?.length) cond.push(sql`exists (select 1 from variants v where v.product_id = p.id and v.active and v.color_family in ${sql(f.color)})`)
  if (f.size?.length) cond.push(sql`exists (select 1 from variants v where v.product_id = p.id and v.active and v.stock is distinct from 0 and v.size in ${sql(f.size)})`)
  if (f.min != null) cond.push(sql`pp.price >= ${f.min}`)
  if (f.max != null) cond.push(sql`pp.price <= ${f.max}`)
  if (f.buyable) cond.push(sql`pp.price is not null and exists (select 1 from variants v where v.product_id = p.id and v.active and v.stock is distinct from 0)`)
  if (f.sale) cond.push(sql`pp.was_price > pp.price`)
  if (f.featured) cond.push(sql`p.featured`)
  if (f.signature) cond.push(sql`p.signature`)
  if (f.exclude) cond.push(sql`p.id <> ${f.exclude}`)
  if (f.ids) cond.push(f.ids.length ? sql`p.id in ${sql(f.ids)}` : sql`false`)
  for (const word of (f.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 6)) {
    const like = `%${word.replace(/[\\%_]/g, '\\$&').replace(/(?<=\w{3})s$/i, '')}%`
    cond.push(sql`(p.name ilike ${like} or p.type ilike ${like} or p.description ilike ${like} or c.name ilike ${like}
      or exists (select 1 from variants v where v.product_id = p.id and v.active and (v.color ilike ${like} or v.color_family ilike ${like})))`)
  }
  return cond.reduce((a, b) => sql`${a} and ${b}`)
}

export async function listProducts(f: Filters = {}, limit = 24, offset = 0): Promise<{ items: Card[]; total: number }> {
  const w = where(f)
  const [items, [{ total }]] = await Promise.all([
    sql<Card[]>`select ${sql.unsafe(cardColumns)} ${sql.unsafe(cardFrom)} where ${w} order by ${sql.unsafe(ORDER[f.sort ?? 'new'] ?? ORDER.new)} limit ${limit} offset ${offset}`,
    sql<{ total: number }[]>`select count(*)::int as total ${sql.unsafe(cardFrom)} where ${w}`,
  ])
  return { items: [...items], total }
}

/** What the filter panel can offer inside the current category or search. */
export async function facets(f: Pick<Filters, 'category' | 'q'>) {
  const w = where(f)
  const base = sql`select p.id, p.type, pp.price ${sql.unsafe(cardFrom)} where ${w}`
  const [types, colors, sizes, [range]] = await Promise.all([
    sql<{ value: string; n: number }[]>`with b as (${base}) select type as value, count(*)::int as n from b where type <> '' group by 1 order by 2 desc, 1`,
    sql<{ value: string; n: number }[]>`with b as (${base}) select v.color_family as value, count(distinct b.id)::int as n from b join variants v on v.product_id = b.id and v.active where v.color_family is not null group by 1 order by 2 desc, 1`,
    sql<{ value: string }[]>`with b as (${base}) select v.size as value from b join variants v on v.product_id = b.id and v.active where v.size is not null group by 1 order by array_position(array['XS','S','M','L','XL','XXL','3XL'], v.size) nulls last, substring(v.size from '^\\d+')::int nulls last, v.size`,
    sql<{ min: number | null; max: number | null }[]>`with b as (${base}) select min(price) as min, max(price) as max from b`,
  ])
  return { types: [...types], colors: [...colors], sizes: sizes.map((s) => s.value), min: range.min, max: range.max }
}

export const getCategories = cache(async (): Promise<Category[]> => [
  ...(await sql<Category[]>`select c.id, c.slug, c.name, c.description, c.image,
    (select count(*)::int from products p where p.category_id = c.id and p.status = 'active') as count
    from categories c where c.active order by c.sort, c.id`),
])

export const getProduct = cache(async (slug: string): Promise<Product | null> => {
  const [p] = await sql<Product[]>`select ${sql.unsafe(cardColumns)}, p.description, p.details, p.size_note, p.model_url, p.meta_title, p.meta_description,
      coalesce((select json_agg(${sql.unsafe(imgJson)} order by i.sort) from product_images i where i.product_id = p.id), '[]') as images,
      coalesce((select json_agg(json_build_object('id', v.id, 'color', v.color, 'color_hex', v.color_hex, 'size', v.size, 'stock', v.stock, 'price', vp.price, 'was_price', vp.was_price) order by v.sort, v.id)
        from variants v join variant_prices vp on vp.variant_id = v.id where v.product_id = p.id and v.active), '[]') as variants
    ${sql.unsafe(cardFrom)} where p.slug = ${slug} and p.status = 'active'`
  return p ?? null
})

/** Ranked by units in confirmed orders. Empty until the shop has real sales. */
export async function bestSellers(limit = 8): Promise<Card[]> {
  const rows = await sql<{ id: number }[]>`select oi.product_id as id from order_items oi join orders o on o.id = oi.order_id
    where o.status in ('confirmed','packed','shipped','delivered') and oi.product_id is not null
    group by 1 order by sum(oi.qty) desc, 1 limit ${limit}`
  if (rows.length < 4) return []
  const { items } = await listProducts({ ids: rows.map((r) => r.id) }, limit)
  const rank = new Map(rows.map((r, i) => [r.id, i]))
  return items.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
}

export type Review = { id: number; name: string; rating: number; body: string; created_at: string; product: string; slug: string }
export const approvedReviews = async (productId?: number, limit = 12): Promise<Review[]> => [
  ...(await sql<Review[]>`select r.id, r.name, r.rating, r.body, r.created_at, p.name as product, p.slug from reviews r join products p on p.id = r.product_id
    where r.status = 'approved' ${productId ? sql`and r.product_id = ${productId}` : sql``} order by r.created_at desc limit ${limit}`),
]
