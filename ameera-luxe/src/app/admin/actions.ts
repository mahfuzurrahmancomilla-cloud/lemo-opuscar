'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { randomInt } from 'node:crypto'
import { z } from 'zod'
import { hashPassword, requireAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { isPhone, normalisePhone, ORDER_STATUS, slugify } from '@/lib/format'
import { OrderError, setOrderStatus } from '@/lib/orders'
import { saveImage, saveModel } from '@/lib/storage'
import type { FormState } from '../(store)/actions'

/* Every action here starts with requireAdmin(): a server action is a public URL. */
const done = (ok: string): FormState => { revalidatePath('/', 'layout'); return { ok } }
const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const on = (f: FormData, k: string) => f.get(k) === 'on' || f.get(k) === '1'
/** '' becomes null; anything else must be a whole number. */
const whole = (label: string, min = 0, max = 10_000_000) => z.string().trim().transform((v, c) => {
  if (!v) return null
  const n = Number(v.replace(/,/g, ''))
  if (!Number.isInteger(n) || n < min || n > max) { c.addIssue({ code: 'custom', message: `${label} must be a whole number${min ? ` of ${min} or more` : ''}.` }); return z.NEVER }
  return n
})
const local = (label: string) => z.string().trim().transform((v, c) => {
  if (!v) return null
  const d = new Date(v + ':00+06:00') // typed in Bangladesh time
  if (isNaN(+d)) { c.addIssue({ code: 'custom', message: `${label} is not a date we can read.` }); return z.NEVER }
  return d
})
const problems = (e: z.ZodError): FormState => ({ error: e.issues[0].message, fields: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) })
const duplicate = (e: unknown) => (e as { code?: string })?.code === '23505'
const isImage = (u: string) => /^\/(products|media|models|brand)\/[\w.-]+$/.test(u) || (!!process.env.SUPABASE_URL && u.startsWith(process.env.SUPABASE_URL + '/storage/v1/object/public/'))

/* ---------- uploads ---------- */
export type Uploaded = { url: string; width: number; height: number; cutout: boolean }
export async function uploadImage(form: FormData): Promise<{ image?: Uploaded; error?: string }> {
  await requireAdmin()
  const f = form.get('file')
  if (!(f instanceof File) || !f.size) return { error: 'Choose a photo first.' }
  try { return { image: await saveImage(f) } } catch (e) { return { error: (e as Error).message } }
}
export async function uploadModel(form: FormData): Promise<{ url?: string; error?: string }> {
  await requireAdmin()
  const f = form.get('file')
  if (!(f instanceof File) || !f.size) return { error: 'Choose a .glb file first.' }
  try { return { url: await saveModel(f) } } catch (e) { return { error: (e as Error).message } }
}

/* ---------- products ---------- */
const productSchema = z.object({
  id: z.number().int().positive().nullable(),
  name: z.string().trim().min(2, 'Enter a product name.').max(120, 'The name is too long.'),
  slug: z.string().trim().max(120).transform(slugify),
  category_id: z.number({ error: 'Choose a category.' }).int().positive('Choose a category.'),
  type: z.string().trim().max(60), description: z.string().trim().max(4000), details: z.string().trim().max(4000), size_note: z.string().trim().max(300),
  price: whole('The price', 1), compare_at: whole('The previous price', 1),
  status: z.enum(['draft', 'active', 'archived']), featured: z.boolean(), signature: z.boolean(), is_placeholder: z.boolean(),
  model_url: z.string().nullable(), meta_title: z.string().trim().max(120), meta_description: z.string().trim().max(300),
  images: z.array(z.object({ url: z.string().refine(isImage, 'One of the photos is not from this shop. Upload it again.'), color: z.string().trim().max(60).nullable(), alt: z.string().trim().max(200), width: z.number().int().positive(), height: z.number().int().positive(), cutout: z.boolean() })).max(60, 'Use at most 60 photos.'),
  variants: z.array(z.object({
    id: z.number().int().positive().nullable(), color: z.string().trim().max(60).nullable(), color_hex: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(), color_family: z.string().trim().max(30).nullable(),
    size: z.string().trim().max(20).nullable(), stock: whole('Stock'), stock_was: whole('Stock'), price: whole('The price of an option', 1), active: z.boolean(),
  })).min(1, 'Add at least one option.').max(300, 'That is more than 300 options. Please split this product.'),
}).refine((p) => p.compare_at == null || (p.price != null && p.compare_at > p.price), { path: ['compare_at'], message: 'The previous price must be higher than the current price. Leave it empty if the price has not dropped.' })
  .refine((p) => p.price != null || p.variants.every((v) => v.price == null), { path: ['price'], message: 'Enter the main price too. Options without their own price use it.' })
  .refine((p) => p.status !== 'active' || p.images.length > 0, { path: ['images'], message: 'Add at least one photo before publishing.' })
  .refine((p) => new Set(p.variants.map((v) => `${v.color ?? ''}|${v.size ?? ''}`.toLowerCase())).size === p.variants.length, { path: ['variants'], message: 'Two options have the same colour and size.' })
export type ProductInput = z.input<typeof productSchema>

export async function saveProduct(input: ProductInput): Promise<{ id?: number; error?: string; field?: string }> {
  await requireAdmin()
  const p = productSchema.safeParse(input)
  if (!p.success) return { error: p.error.issues[0].message, field: String(p.error.issues[0].path[0] ?? '') }
  const { id, images, variants, ...d } = p.data
  const row = { ...d, slug: d.slug || slugify(d.name), type: d.type, meta_title: d.meta_title || null, meta_description: d.meta_description || null, model_url: d.model_url && (/^\/(models|media)\/[\w.-]+\.glb$/.test(d.model_url) || isImage(d.model_url)) ? d.model_url : null }
  if (!row.slug) return { error: 'Enter a web address using English letters or numbers.', field: 'slug' }
  try {
    const saved = await sql.begin(async (tx) => {
      const [r] = id
        ? await tx<{ id: number }[]>`update products set ${tx(row)}, updated_at = now() where id = ${id} returning id`
        : await tx<{ id: number }[]>`insert into products ${tx(row)} returning id`
      if (!r) throw new OrderError('This product no longer exists.')
      await tx`delete from product_images where product_id = ${r.id}`
      if (images.length) await tx`insert into product_images ${tx(images.map((i, sort) => ({ ...i, color: i.color || null, alt: i.alt || [d.name, i.color && `in ${i.color.toLowerCase()}`].filter(Boolean).join(' '), sort, product_id: r.id })))}`
      const old = await tx<{ id: number }[]>`select id from variants where product_id = ${r.id} for update`
      const mine = new Set(old.map((v) => v.id)), keep = variants.filter((v) => v.id && mine.has(v.id)).map((v) => v.id!)
      const gone = old.map((v) => v.id).filter((v) => !keep.includes(v))
      // Options that appear on past orders are hidden rather than deleted, so a return can still go back into stock.
      if (gone.length) {
        await tx`delete from variants v where v.id in ${tx(gone)} and not exists (select 1 from order_items i where i.variant_id = v.id)`
        await tx`update variants set active = false, color = coalesce(color, '') || ' (removed ' || id || ')' where id in ${tx(gone)} and active`
      }
      if (keep.length) await tx`update variants set color = '__' || id where id in ${tx(keep)}` // lets two options swap names
      for (const [sort, { id: vid, stock, stock_was, ...v }] of variants.entries()) {
        const x = { ...v, color: v.color || null, size: v.size || null, color_hex: v.color ? v.color_hex : null, color_family: v.color ? v.color_family || null : null, sort }
        if (vid && mine.has(vid)) {
          await tx`update variants set ${tx(x)} where id = ${vid}`
          // Only touch stock that was edited, and apply the difference so a sale made meanwhile is not lost.
          if (stock !== stock_was) await tx`update variants set stock = case when ${stock}::int is null then null when stock is null or ${stock_was}::int is null then ${stock}::int else greatest(0, stock + ${stock}::int - ${stock_was}::int) end where id = ${vid}`
        } else await tx`insert into variants ${tx({ ...x, stock, product_id: r.id })}`
      }
      return r.id
    })
    revalidatePath('/', 'layout')
    return { id: saved }
  } catch (e) {
    if (e instanceof OrderError) return { error: e.message }
    if (duplicate(e)) return { error: 'Another product already uses that web address. Change it and save again.', field: 'slug' }
    console.error('product save failed', e)
    return { error: 'The product could not be saved. Please try again.' }
  }
}
export async function quickProduct(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const p = z.object({ id: z.coerce.number().int(), price: whole('The price', 1), status: z.enum(['draft', 'active', 'archived']) }).safeParse(Object.fromEntries(f))
  if (!p.success) return problems(p.error)
  const { id, price, status } = p.data
  const [r] = await sql<{ compare_at: number | null; n: number }[]>`select compare_at, (select count(*)::int from product_images where product_id = products.id) as n from products where id = ${id}`
  if (!r) return { error: 'Product not found.' }
  if (status === 'active' && !r.n) return { error: 'Add a photo before publishing.' }
  await sql`update products set price = ${price}, status = ${status}, compare_at = case when compare_at > ${price ?? 0} and ${price}::int is not null then compare_at end, updated_at = now() where id = ${id}`
  return done('Saved')
}
export async function deleteProduct(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const id = Number(f.get('id'))
  const [used] = await sql`select 1 from order_items where product_id = ${id} limit 1`
  if (used) return { error: 'This product is on past orders, so it cannot be deleted. Set it to archived to hide it.' }
  await sql`delete from products where id = ${id}`
  revalidatePath('/', 'layout'); redirect('/admin/products')
}

/* ---------- orders ---------- */
export async function orderStatus(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const status = str(f, 'status')
  if (!(status in ORDER_STATUS)) return { error: 'Choose the new status.' }
  try { await setOrderStatus(Number(f.get('id')), status, str(f, 'note').slice(0, 300)) } catch (e) { if (e instanceof OrderError) return { error: e.message }; throw e }
  return done('Order updated')
}
/** Records money the shop has seen itself: cash from the courier, or a Send Money transaction. Never used for gateway payments. */
export async function orderPayment(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const id = Number(f.get('id')), to = str(f, 'to')
  const msg = await sql.begin(async (tx) => {
    const [o] = await tx<{ payment_method: string; payment_status: string; total: number }[]>`select payment_method, payment_status, total from orders where id = ${id} for update`
    if (!o) return 'Order not found.'
    if (to === 'paid') {
      if (o.payment_status === 'paid') return null
      if (o.payment_method === 'cod') await tx`insert into payments (order_id, provider, amount, status) values (${id}, 'cod', ${o.total}, 'succeeded')`
      else if (o.payment_method.endsWith('_manual')) await tx`update payments set status = 'succeeded', updated_at = now() where order_id = ${id} and status = 'submitted'`
      else return 'Only the payment gateway can mark this order as paid.'
    } else if (to === 'failed') {
      if (o.payment_status !== 'awaiting_verification') return 'This payment is not waiting to be checked.'
      await tx`update payments set status = 'failed', updated_at = now() where order_id = ${id} and status = 'submitted'`
    } else if (to === 'refunded') { if (o.payment_status !== 'paid') return 'Only a paid order can be marked as refunded.' }
    else return 'Choose what happened.'
    await tx`update orders set payment_status = ${to} where id = ${id}`
    return null
  })
  return msg ? { error: msg } : done('Payment updated')
}

/* ---------- categories, offers, coupons ---------- */
export async function saveCategory(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const p = z.object({ name: z.string().trim().min(2, 'Enter a category name.').max(60), description: z.string().trim().max(300), image: z.string().refine((v) => !v || isImage(v), 'Upload the photo again.'), sort: whole('Position') }).safeParse(Object.fromEntries(f))
  if (!p.success) return problems(p.error)
  const id = Number(f.get('id')) || null, d = { ...p.data, image: p.data.image || null, sort: p.data.sort ?? 0, active: on(f, 'active') }
  if (id) await sql`update categories set ${sql(d)} where id = ${id}`
  else {
    const slug = slugify(d.name)
    if (!slug) return { error: 'Use English letters in the name, so the category can have a web address.' }
    try { await sql`insert into categories ${sql({ ...d, slug })}` } catch (e) { if (duplicate(e)) return { error: 'There is already a category with that name.' }; throw e }
  }
  return done(id ? 'Saved' : 'Category added')
}
export async function saveOffer(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const p = z.object({ name: z.string().trim().min(2, 'Give the offer a name.').max(80), percent: whole('The discount', 1, 90), category_id: whole('Category'), starts_at: local('The start'), ends_at: local('The end') }).safeParse(Object.fromEntries(f))
  if (!p.success) return problems(p.error)
  if (!p.data.percent) return { error: 'Enter a discount between 1 and 90 percent.' }
  if (p.data.starts_at && p.data.ends_at && p.data.ends_at <= p.data.starts_at) return { error: 'The offer must end after it starts.' }
  await sql`insert into offers ${sql(p.data)}`
  return done('Offer added')
}
export async function saveCoupon(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const p = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, 'Use 3 to 20 letters and numbers for the code.'), kind: z.enum(['percent', 'fixed', 'free_delivery']), value: whole('The amount'), min_subtotal: whole('The minimum order'), max_discount: whole('The largest discount', 1), usage_limit: whole('The number of uses', 1), starts_at: local('The start'), ends_at: local('The end') }).safeParse(Object.fromEntries(f))
  if (!p.success) return problems(p.error)
  const d = { ...p.data, value: p.data.kind === 'free_delivery' ? 0 : p.data.value ?? 0, min_subtotal: p.data.min_subtotal ?? 0 }
  if (d.kind === 'percent' && (d.value < 1 || d.value > 90)) return { error: 'Enter a percentage between 1 and 90.' }
  if (d.kind === 'fixed' && d.value < 1) return { error: 'Enter how many taka to take off.' }
  if (d.starts_at && d.ends_at && d.ends_at <= d.starts_at) return { error: 'The coupon must end after it starts.' }
  try { await sql`insert into coupons ${sql(d)}` } catch (e) { if (duplicate(e)) return { error: 'That code already exists.' }; throw e }
  return done('Coupon added')
}

/* ---------- on/off and delete, for simple rows ---------- */
const ROWS = { offers: 'offers', coupons: 'coupons', banners: 'banners' } as const
export async function rowAction(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const table = ROWS[str(f, 'table') as keyof typeof ROWS], id = Number(f.get('id'))
  if (!table) return { error: 'Unknown item.' }
  if (str(f, 'do') === 'delete') await sql`delete from ${sql(table)} where id = ${id}`
  else await sql`update ${sql(table)} set active = not active where id = ${id}`
  return done('Saved')
}

/** For customers who write from their registered WhatsApp number. The password is shown once and signs them out everywhere. */
export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const pw = Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('')
  const [u] = await sql<{ id: number }[]>`update users set password_hash = ${await hashPassword(pw)} where phone = ${str(f, 'phone')} and role = 'customer' returning id`
  if (!u) return { error: 'No customer account uses that number.' }
  await sql`delete from sessions where user_id = ${u.id}`
  return { ok: `New password: ${pw}` }
}

/* ---------- reviews, banners, pages, settings ---------- */
export async function reviewStatus(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const s = str(f, 'status')
  if (!['approved', 'rejected'].includes(s)) return { error: 'Choose approve or hide.' }
  await sql`update reviews set status = ${s} where id = ${Number(f.get('id'))}`
  return done('Saved')
}
export async function saveBanner(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const p = z.object({
    title: z.string().trim().min(2, 'Enter a headline.').max(80), subtitle: z.string().trim().max(160), cta: z.string().trim().max(40),
    href: z.string().trim().regex(/^\/(?!\/)|^https:\/\//, 'The link must start with / or https://').max(300),
    image: z.string().refine(isImage, 'Add a photo.'), width: z.coerce.number().int().positive(), height: z.coerce.number().int().positive(), sort: whole('Position'),
  }).safeParse(Object.fromEntries(f))
  if (!p.success) return problems(p.error)
  const id = Number(f.get('id')) || null, d = { ...p.data, sort: p.data.sort ?? 0 }
  if (id) await sql`update banners set ${sql(d)} where id = ${id}`; else await sql`insert into banners ${sql(d)}`
  return done(id ? 'Saved' : 'Banner added')
}
export async function savePage(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const title = str(f, 'title'), body = str(f, 'body').replace(/\r\n/g, '\n')
  if (!title || !body) return { error: 'A page needs a title and some text.' }
  await sql`update pages set title = ${title.slice(0, 120)}, body = ${body.slice(0, 40000)}, updated_at = now() where slug = ${str(f, 'slug')}`
  return done('Saved')
}

const mobile = (label: string, optional = false) => z.string().transform(normalisePhone).refine((v) => (optional && !v) || isPhone(v), `${label} must be an 11-digit mobile number.`)
const code = (label: string, re: RegExp) => z.string().trim().refine((v) => !v || re.test(v), `${label} does not look right. Copy it again from the provider.`)
const SECTIONS = {
  store: z.object({
    name: z.string().trim().min(2, 'Enter the shop name.').max(60), tagline: z.string().trim().max(100), phone: mobile('The phone'), whatsapp: mobile('WhatsApp'),
    email: z.union([z.literal(''), z.email('Enter an email like name@example.com, or leave it empty.')]), address: z.string().trim().min(5, 'Enter the showroom address.').max(200), hours: z.string().trim().max(100),
    facebook: z.string().trim().regex(/^https:\/\/(www\.)?facebook\.com\//, 'The Facebook link must start with https://www.facebook.com/'), instagram: z.string().trim().transform((v) => v.replace(/^@/, '')).pipe(z.string().regex(/^[\w.]{1,30}$/, 'Enter the Instagram name only, without the link.')), announcement: z.string().trim().max(90),
  }),
  delivery: z.object({ inside_dhaka: whole('The charge inside Dhaka').refine((v) => v != null, 'Enter the charge inside Dhaka.'), outside_dhaka: whole('The charge outside Dhaka').refine((v) => v != null, 'Enter the charge outside Dhaka.'), inside_eta: z.string().trim().max(60), outside_eta: z.string().trim().max(60), free_over: whole('The free delivery amount', 1) }),
  payments: z.object({ bkash_number: mobile('The bKash number', true), nagad_number: mobile('The Nagad number', true) }),
  tracking: z.object({ ga4: code('The Google Analytics ID', /^G-[A-Z0-9]{4,20}$/), google_ads: code('The Google Ads ID', /^AW-\d{6,15}$/), google_ads_label: code('The conversion label', /^[\w-]{5,40}$/), meta_pixel: code('The Meta Pixel ID', /^\d{8,20}$/), search_console: code('The Search Console code', /^[\w-]{20,100}$/) }),
}
export async function saveSettings(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const key = str(f, 'section') as keyof typeof SECTIONS
  if (!(key in SECTIONS)) return { error: 'Unknown settings section.' }
  const p = SECTIONS[key].safeParse(Object.fromEntries(f))
  if (!p.success) return problems(p.error)
  const extra = key === 'delivery' ? { confirmed: true } : key === 'payments' ? { cod: on(f, 'cod') } : {}
  await sql`insert into settings ${sql({ key, value: sql.json({ ...p.data, ...extra } as never) })} on conflict (key) do update set value = excluded.value, updated_at = now()`
  return done('Saved')
}
export async function tickChecklist(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin()
  const k = str(f, 'item')
  if (!['policies', 'rights'].includes(k)) return { error: 'Unknown item.' }
  await sql`update settings set value = value || ${sql.json({ [k]: true })}, updated_at = now() where key = 'checklist'`
  return done('Done')
}
