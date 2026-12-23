// Loads the first catalogue. Safe to re-run: it never touches a product, setting or page that already exists.
import { readFile } from 'node:fs/promises'
import { sql } from './_db.mjs'
const json = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'))
const catalog = await json('../data/catalog.json')
const site = await json('../data/site.json')

const named = [[/burgundy|red|cherry|cognac/i, 'Red'], [/navy|blue|indigo|sky/i, 'Blue'], [/black|charcoal/i, 'Black'], [/olive|green|emerald|mint|forest|teal|pistachio/i, 'Green'],
  [/lilac|violet|plum|aubergine/i, 'Purple'], [/pink|rose|blush/i, 'Pink'], [/grey|silver|smoke/i, 'Grey'], [/white|ivory|pearl/i, 'White'], [/gold|honey|yellow/i, 'Yellow'],
  [/beige|cream|nude|champagne|sand/i, 'Beige'], [/tan|camel|brown|coffee|espresso|taupe|chestnut|tortoise|khaki|amber/i, 'Brown']]
function family(name, hex) {
  const hit = named.find(([re]) => re.test(name)); if (hit) return hit[1]
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  if (l < 0.17) return 'Black'
  if (l > 0.86) return 'White'
  if (s < 0.12) return 'Grey'
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  if (h < 14 || h > 335) return l > 0.62 ? 'Pink' : 'Red'
  if (h < 45) return l > 0.66 ? 'Beige' : s > 0.75 && l > 0.45 ? 'Orange' : 'Brown'
  if (h < 68) return l > 0.7 ? 'Beige' : 'Yellow'
  if (h < 175) return 'Green'
  if (h < 250) return 'Blue'
  return l > 0.8 ? 'Pink' : 'Purple'
}

await sql.begin(async (tx) => {
  for (const [i, c] of site.categories.entries())
    await tx`insert into categories ${tx({ ...c, sort: i })} on conflict (slug) do nothing`
  const cats = Object.fromEntries((await tx`select slug, id from categories`).map((c) => [c.slug, c.id]))
  for (const [k, v] of Object.entries(site.settings))
    await tx`insert into settings (key, value) values (${k}, ${tx.json(v)}) on conflict do nothing`
  for (const p of site.pages) await tx`insert into pages ${tx(p)} on conflict do nothing`
  if (!(await tx`select 1 from banners limit 1`).length)
    for (const [i, b] of site.banners.entries()) await tx`insert into banners ${tx({ ...b, sort: i })}`

  let added = 0
  for (const [i, p] of catalog.entries()) {
    const [row] = await tx`insert into products ${tx({
      slug: p.slug, name: p.name, category_id: cats[p.category], type: p.type, description: p.description, details: p.details ?? '', price: p.price,
      status: 'active', featured: p.featured, signature: p.signature,
      size_note: p.sizes.length ? 'Choose the size you want. We confirm it is available by phone before dispatch.' : '',
      created_at: new Date(Date.now() - i * 60_000),
    })} on conflict (slug) do nothing returning id`
    if (!row) continue
    added++
    let sort = 0
    for (const c of p.colors.length ? p.colors : [{ color: null, hex: null }]) for (const size of p.sizes.length ? p.sizes : [null])
      await tx`insert into variants ${tx({ product_id: row.id, color: c.color, color_hex: c.hex, color_family: c.color && family(c.color, c.hex), size, price: p.size_prices?.[size] ?? null, sort: sort++ })}`
    for (const [s, im] of p.images.entries()) await tx`insert into product_images ${tx({ ...im, product_id: row.id, sort: s })}`
  }
  console.log(`seeded ${added} new products (${catalog.length} in the catalogue file)`)
})
await sql.end()
