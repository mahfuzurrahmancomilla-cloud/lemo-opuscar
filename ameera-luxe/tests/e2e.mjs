/* End-to-end tests. They wipe the database they run on, so its name must end in "_test".
   npm run build && TEST_DATABASE_URL=postgres://.../ameera_test npm run test:e2e      (optional: pass suite names to run some) */
import { spawn, execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import postgres from 'postgres'
import sharp from 'sharp'
import { startGateways, state as gw } from './mock-gateways.mjs'

const req = createRequire(import.meta.url)
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright')
const URL_ = process.env.TEST_DATABASE_URL
if (!URL_ || !new URL(URL_).pathname.endsWith('_test')) { console.error('Set TEST_DATABASE_URL to a database whose name ends in "_test". Its contents are deleted.'); process.exit(1) }
const PORT = 3100, BASE = `http://localhost:${PORT}`, ADMIN = { phone: '01700000001', password: 'only-for-tests-1' }
const env = { ...process.env, DATABASE_URL: URL_, SITE_URL: BASE, ADMIN_PASSWORD: ADMIN.password, SUPABASE_URL: '', INSTAGRAM_ACCESS_TOKEN: '', BKASH_BASE_URL: 'http://localhost:4100/bk', BKASH_APP_KEY: 'k', BKASH_APP_SECRET: 's', BKASH_USERNAME: 'u', BKASH_PASSWORD: 'p', SSLCZ_BASE_URL: 'http://localhost:4100', SSLCZ_STORE_ID: 's', SSLCZ_STORE_PASSWORD: 'x' }
const sql = postgres(URL_, { onnotice: () => {}, max: 5 })
await sql.unsafe('drop schema public cascade; create schema public')
for (const a of [['scripts/migrate.mjs'], ['scripts/seed.mjs'], ['scripts/create-admin.mjs', ADMIN.phone, 'Test Admin']]) execFileSync('node', a, { env, stdio: 'pipe' })
await sql`update settings set value = value || '{"inside_dhaka":80,"outside_dhaka":150}' where key = 'delivery'` // the starting catalogue delivers free; most checks need real amounts
const uploadsBefore = new Set(existsSync('uploads') ? readdirSync('uploads') : [])
const mock = await startGateways(4100)
const server = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { env, stdio: ['ignore', 'pipe', 'pipe'] })
let log = ''; server.stdout.on('data', (d) => (log += d)); server.stderr.on('data', (d) => (log += d))
for (let i = 0; i < 60; i++) { if (await fetch(BASE + '/api/health').then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 250)) }
const browser = await chromium.launch()

let pass = 0; const failed = [], errors = []
const ok = (c, name, extra = '') => { if (c) pass++; else { failed.push(name); console.log('  FAIL', name, extra) } return c }
const eq = (a, b, name) => ok(a === b, name, `got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`)
async function visitor(o = {}) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, baseURL: BASE, reducedMotion: 'reduce', ...o }), p = await c.newPage()
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(p.url() + ' ' + e.message)); p.on('console', (m) => m.type() === 'error' && !/status of (404|401)|ERR_FAILED/.test(m.text()) && errors.push(p.url() + ' ' + m.text().slice(0, 200)))
  return p
}
const go = (p, u) => p.goto(u + (u.includes('?') ? '&' : '?') + 'no3d', { waitUntil: 'networkidle' })
const row = async (q) => (await q)[0]
const addToBag = async (p, slug, { color, size } = {}) => {
  await go(p, `/product/${slug}${color ? `?color=${encodeURIComponent(color)}` : ''}`)
  if (size) await p.locator('main label', { has: p.locator('input[name^=size-]') }).filter({ hasText: new RegExp(`^${size}( ৳|$)`) }).first().click()
  await p.locator('main').getByRole('button', { name: 'Add to bag', exact: true }).first().click(); await p.locator('dialog[open] [data-total]').waitFor()
}
const fill = async (p, o = {}) => {
  const d = { name: 'Nadia Rahman', phone: '01812345678', district: 'Dhaka (city)', area: 'Dhanmondi', address: 'House 12, Road 5', method: 'cod', ...o }
  await p.selectOption('[name=district]', d.district)
  for (const k of ['name', 'phone', 'area', 'address']) await p.fill(`[name=${k}]`, d[k])
  await p.check(`[name=method][value=${d.method}]`); await p.waitForLoadState('networkidle'); await p.locator('[data-total]').waitFor()
}
const place = async (p) => { await p.locator('[data-place-order]').click(); await p.waitForURL(/\/order\//); await p.locator('[data-order-number]').waitFor(); return p.locator('[data-order-number]').innerText() }
const order = async (n) => row(sql`select * from orders where number = ${n}`)
const signIn = async () => { const p = await visitor(); await p.goto('/admin'); await p.fill('[name=phone]', ADMIN.phone); await p.fill('[name=password]', ADMIN.password); await p.locator('main form button').click(); await p.waitForURL('**/admin'); return p }

const suites = {
  /* every page in the sitemap and every internal link on it */
  async links() {
    const map = [...(await (await fetch(BASE + '/sitemap.xml')).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].replace(BASE, '') || '/')
    ok(map.length > 70, 'sitemap lists the shop', map.length)
    const seen = new Set(map), queue = [...new Set([...map, '/bag', '/checkout', '/wishlist', '/account'])], imgs = new Set(), titles = new Map(); let n = 0
    const work = async () => { for (let u; (u = queue.shift()); ) {
      const r = await fetch(BASE + u), h = await r.text(); n++
      if (!r.ok) { ok(false, `page ${u}`, r.status); continue }
      const t = h.match(/<title>(.*?)<\/title>/)?.[1], d = h.match(/<meta name="description" content="([^"]+)"/)?.[1]
      if (map.includes(u)) { ok(t && d && d.length > 20, `title and description on ${u}`, `${t} | ${d}`); ok(!titles.has(t), `unique title on ${u}`, t); titles.set(t, u); ok(h.includes(`rel="canonical"`), `canonical on ${u}`) }
      eq((h.match(/<h1[\s>]/g) ?? []).length, 1, `one h1 on ${u}`)
      for (const [, l] of h.matchAll(/href="(\/[^"#]*)"/g)) { const x = l.replaceAll('&amp;', '&'); if (!/^\/(_next|icon)/.test(x) && !seen.has(x) && seen.size < 420) { seen.add(x); queue.push(x) } }
      for (const [, s] of h.matchAll(/url=(%2F[^&"]+)/g)) imgs.add(decodeURIComponent(s))
    } }
    await Promise.all(Array.from({ length: 8 }, work))
    for (const i of imgs) ok(existsSync('public' + i), `image exists ${i}`)
    console.log(`  ${n} pages, ${imgs.size} images`)
    for (const u of ['/product/nope', '/shop/nope', '/order/nope', '/info/nope', '/nope']) eq((await fetch(BASE + u)).status, 404, `404 for ${u}`)
    for (const f of ['/brand/share.jpg', '/robots.txt', '/icon.svg', '/models/perfume.glb', '/models/attar.glb', '/models/emblem.glb']) eq((await fetch(BASE + f)).status, 200, `file ${f}`)
    const h = await (await fetch(BASE + '/product/woven-knot-clutch')).text(), ld = [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap((m) => { const j = JSON.parse(m[1]); return [j].flat().flatMap((x) => x['@graph'] ?? [x]) }), prod = ld.find((x) => x['@type'] === 'Product')
    ok(prod?.offers && !prod.aggregateRating, 'Product schema with price and no invented rating'); ok(ld.some((x) => x['@type'] === 'BreadcrumbList'), 'breadcrumb schema')
  },
  /* the optimised picture must be the right picture */
  async pictures() {
    const files = readdirSync('public/products').filter((_, i) => i % 3 === 0), sig = (b) => sharp(b).resize(16, 16, { fit: 'fill' }).removeAlpha().raw().toBuffer(); let bad = 0
    await Promise.all(files.map(async (f) => { const r = await fetch(`${BASE}/_next/image?url=${encodeURIComponent('/products/' + f)}&w=420&q=75`, { headers: { accept: 'image/avif,image/webp' } }), [a, b] = [await sig(Buffer.from(await r.arrayBuffer())), await sig(readFileSync('public/products/' + f))]; if (a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length > 12) bad++ }))
    eq(bad, 0, `${files.length} optimised pictures match their originals`)
  },
  async browse() {
    const p = await visitor(); await go(p, '/shop/ladies-bags')
    const count = () => p.locator('main article').count(), prices = () => p.$$eval('main article', (a) => a.map((x) => Number(x.innerText.match(/৳([\d,]+)/)?.[1]?.replace(/,/g, '') ?? NaN)).filter((x) => !isNaN(x)))
    const all = await count(); ok(all > 8, 'category lists products', all)
    await p.getByLabel('Sort by').selectOption('price-asc'); await p.waitForURL(/sort=price-asc/); await p.waitForLoadState('networkidle'); let v = await prices(); ok(v.length > 5 && v.every((x, i) => !i || v[i - 1] <= x), 'sorts by price', v)
    await p.getByRole('button', { name: /^Filter/ }).click(); await p.locator('dialog[open] label', { hasText: 'Red' }).first().click(); await p.waitForURL(/color=Red/); await p.fill('dialog[open] [name=max]', '2000'); await p.locator('dialog[open]').getByRole('button', { name: 'Set' }).click(); await p.waitForURL(/max=2000/); await p.waitForLoadState('networkidle')
    await p.locator('dialog[open]').getByRole('button', { name: /^Show/ }).click(); v = await prices(); const [db] = await sql`select count(distinct p.id)::int as n from products p join variants v on v.product_id = p.id and v.color_family = 'Red' join categories c on c.id = p.category_id where c.slug = 'ladies-bags' and p.price <= 2000 and p.status = 'active'`
    eq(await count(), db.n, 'colour and price filters match the database'); ok(v.every((x) => x <= 2000), 'price limit respected')
    await p.getByRole('button', { name: 'Clear all' }).click(); await p.waitForURL((u) => !u.search.includes('color')); await p.waitForLoadState('networkidle'); eq(await count(), all, 'clearing filters restores the list')
    await p.getByRole('button', { name: 'Search' }).first().click(); await p.locator('dialog[open] input').first().fill('loafer'); await p.locator('dialog[open] a[href^="/product/"]').first().waitFor(); ok((await p.locator('dialog[open] a[href^="/product/"]').count()) > 0, 'search suggests products'); await p.keyboard.press('Enter'); await p.waitForURL(/q=loafer/); ok((await count()) > 0, 'search results page')
    await go(p, '/shop?q=zzzz'); ok(await p.getByText('Nothing matches').isVisible(), 'empty search explains itself')
    // quick view, wishlist, recently viewed
    await go(p, '/shop'); const card = p.locator('article[data-product=woven-knot-clutch]').first(); await card.hover(); await card.getByRole('button', { name: 'Quick view' }).click(); await p.locator('dialog[open]').getByRole('button', { name: 'Add to bag' }).click(); await p.locator('dialog[open] [data-total]').waitFor(); ok(true, 'quick view adds to bag'); await p.keyboard.press('Escape')
    await card.getByRole('button', { name: /Save .* to wishlist/ }).click(); await go(p, '/wishlist'); ok(await p.locator('main article[data-product=woven-knot-clutch]').isVisible(), 'wishlist keeps a product')
    // product page
    await go(p, '/product/woven-knot-clutch'); const src = await p.locator('main img').first().getAttribute('src'); await p.locator('main label[title=Burgundy]').first().click(); await p.waitForTimeout(400); ok((await p.locator('main img').first().getAttribute('src')) !== src, 'choosing a colour changes the photo')
    await p.getByRole('button', { name: /^Enlarge photograph 1/ }).click(); await p.getByRole('button', { name: 'Zoom in' }).click(); ok(await p.locator('[data-zoomed=true]').isVisible(), 'zoom works'); await p.getByRole('button', { name: 'Close photographs' }).click()
    ok((await p.locator('main a[href*="wa.me/8801999893812"]').count()) > 0, 'WhatsApp link carries the shop number')
    // ordering on WhatsApp: the message carries what was chosen
    const wa = async (l) => decodeURIComponent((await l.getAttribute('href')).replace('https://wa.me/8801999893812?text=', '')); const w = await visitor(); await w.context().route('https://wa.me/**', (r) => r.fulfill({ body: 'ok' })); await w.context().route('https://api.whatsapp.com/**', (r) => r.fulfill({ body: 'ok' }))
    await go(w, '/product/ajwah-attar'); const wo = w.locator('main [data-wa-order]').first(); await wo.click(); ok(await w.getByText('Please choose a size first.').isVisible() && w.context().pages().length === 1, 'WhatsApp order asks for a size first')
    await w.locator('main label', { hasText: /^6 ml/ }).click(); await w.locator('[data-price]', { hasText: /^৳/ }).waitFor(); await w.locator('main').getByRole('button', { name: 'One more' }).first().click(); const m1 = await wa(wo); ok(m1.includes('Ajwah Attar, size 6 ml') && m1.includes('2 x ৳899 = ৳1,798') && m1.includes('/product/ajwah-attar'), 'WhatsApp order from a product', m1)
    await w.locator('main').getByRole('button', { name: 'Add to bag', exact: true }).first().click(); await w.locator('dialog[open] [data-wa-order]').waitFor(); ok((await wa(w.locator('dialog[open] [data-wa-order]'))).includes('Total before delivery: ৳1,798'), 'WhatsApp order from the bag')
    await go(w, '/bag'); ok(await w.locator('main [data-wa-order]').isVisible(), 'WhatsApp order on the bag page')
    await go(w, '/checkout'); await fill(w); await w.waitForFunction(() => document.querySelector('[data-total]').textContent.includes('1,878')); const [pop] = await Promise.all([w.context().waitForEvent('page'), w.locator('main [data-wa-order]').click()]); await pop.close(); const m2 = await wa(w.locator('main [data-wa-order]')); ok(m2.includes('Total: ৳1,878') && m2.includes('Name: Nadia Rahman') && m2.includes('Address: House 12, Road 5, Dhanmondi, Dhaka (city)'), 'WhatsApp order from checkout carries the address', m2)
    await go(p, '/product/silk-print-hobo'); ok(await p.getByText('Ask for the price on WhatsApp').first().isVisible() && !(await p.getByRole('button', { name: 'Add to bag' }).count()), 'unpriced product cannot be bought'); ok((await p.locator('main').innerText()).includes('Woven Knot Clutch'), 'recently viewed')
    // attar costs more in a bigger bottle
    await go(p, '/product/ajwah-attar'); eq(await p.locator('[data-price]').innerText(), 'From ৳250', 'attar shows its lowest price'); await p.locator('main label', { hasText: /^6 ml/ }).click(); await p.locator('[data-price]', { hasText: /^৳/ }).waitFor(); eq(await p.locator('[data-price]').innerText(), '৳899', 'choosing 6 ml shows its price')
    await p.locator('main').getByRole('button', { name: 'Add to bag', exact: true }).first().click(); await p.locator('dialog[open] [data-total]').waitFor(); ok((await p.locator('dialog[open]').innerText()).includes('৳899'), 'the bag charges the 6 ml price')
    await p.locator('dialog[open]').getByRole('button', { name: 'Remove Ajwah Attar' }).click()
    const [six] = await sql`select v.id from variants v join products q on q.id = v.product_id where q.slug = 'ajwah-attar' and v.size = '12 ml'`; const priced = async (district) => (await p.request.post('/api/quote', { data: { items: [{ variantId: six.id, qty: 2 }], district } })).json()
    eq((await priced('Sylhet')).total, 2 * 1499 + 150, 'server prices 12 ml itself')
    await go(p, '/product/textured-panjabi'); await p.locator('main').getByRole('button', { name: 'Add to bag', exact: true }).click(); ok(await p.getByText('Please choose a size first.').isVisible(), 'size must be chosen')
    await p.locator('main').getByRole('button', { name: 'Buy now' }).click(); ok(p.url().includes('/product/'), 'buy now also asks for a size')
    await go(p, '/'); const ph = 'a@example.com'; await p.fill('#news', 'nope'); await p.getByRole('button', { name: 'Sign up' }).click(); await p.getByText('Enter an email address').waitFor(); await p.fill('#news', ph); await p.getByRole('button', { name: 'Sign up' }).click(); await p.getByText('You are on the list').waitFor(); ok(await row(sql`select 1 from subscribers where email = ${ph}`), 'newsletter saves the address')
  },
  async checkout() {
    const [v] = await sql`select v.id from variants v join products p on p.id = v.product_id where p.slug = 'woven-knot-clutch' and v.color = 'Black'`
    await sql`insert into coupons (code, kind, value, min_subtotal, usage_limit) values ('TEN','percent',10,1000,1), ('BIG','fixed',100,90000,null)`
    const p = await visitor(); await addToBag(p, 'woven-knot-clutch', { color: 'Black' })
    await p.locator('dialog[open]').getByRole('button', { name: 'One more' }).click(); await p.waitForFunction(() => document.querySelector('dialog[open] [data-total]')?.textContent.includes('4,198')); ok(true, 'quantity updates the total')
    await go(p, '/checkout'); await p.locator('[data-total]').waitFor(); await p.locator('[data-place-order]').click(); await p.locator('#e-name').waitFor(); ok((await p.locator('[aria-invalid=true]').count()) >= 5, 'empty form shows an error on each field')
    await p.fill('#coupon', 'big'); await p.getByRole('button', { name: 'Apply' }).click(); await p.getByText('needs an order of').waitFor(); await p.fill('#coupon', 'nope'); await p.getByRole('button', { name: 'Apply' }).click(); await p.getByText('This code is not valid').waitFor(); ok(true, 'bad coupons are refused with a reason')
    await p.fill('#coupon', 'ten'); await p.getByRole('button', { name: 'Apply' }).click(); await p.getByText('TEN:').waitFor()
    await fill(p, { phone: '123' }); await p.locator('[data-place-order]').click(); await p.locator('#e-phone').waitFor(); ok(true, 'bad phone refused')
    await fill(p, { district: 'Sylhet', phone: '+880 1812-345678' }); await p.waitForFunction(() => document.querySelector('[data-total]').textContent.includes('3,928')); ok(true, 'outside Dhaka: 4198 - 420 + 150')
    await p.selectOption('[name=district]', 'Dhaka (city)'); await p.waitForFunction(() => document.querySelector('[data-total]').textContent.includes('3,858')); ok(true, 'inside Dhaka: 4198 - 420 + 80')
    await p.evaluate(() => { const b = document.querySelector('[data-place-order]'); b.click(); b.click(); b.click() }); await p.waitForURL(/\/order\//); const n = await p.locator('[data-order-number]').innerText(), o = await order(n)
    eq((await sql`select 1 from orders where phone = '01812345678' and coupon_code = 'TEN'`).length, 1, 'pressing the button three times makes one order')
    ok(o.total === 3858 && o.discount === 420 && o.delivery === 80 && o.payment_status === 'unpaid' && o.status === 'pending' && o.phone === '01812345678', 'order saved correctly', JSON.stringify(o)); ok((await p.locator('main').innerText()).includes('Thank you, Nadia'), 'confirmation page')
    eq(await p.evaluate(() => JSON.parse(localStorage['ameera-luxe']).bag.length), 0, 'bag is emptied after ordering')
    const p2 = await visitor(); await addToBag(p2, 'woven-knot-clutch', { color: 'Black' }); await go(p2, '/checkout'); await p2.fill('#coupon', 'ten'); await p2.getByRole('button', { name: 'Apply' }).click(); await p2.getByText('fully used').waitFor(); ok(true, 'coupon use limit holds')
    await go(p2, '/track'); await p2.fill('[name=number]', n); await p2.fill('[name=phone]', '01911111111'); await p2.getByRole('button', { name: 'Find my order' }).click(); await p2.getByText('could not find an order').waitFor(); eq(await p2.inputValue('[name=number]'), n, 'typed values stay after an error'); await p2.fill('[name=phone]', '01812345678'); await p2.getByRole('button', { name: 'Find my order' }).click(); await p2.waitForURL(/\/order\//); ok(true, 'order tracking')
    // a price that changes while someone is checking out must never be charged silently
    const p3 = await visitor(); await addToBag(p3, 'side-zip-loafer', { size: '41' }); await go(p3, '/checkout'); await fill(p3, { phone: '01512345678' }); await sql`update products set price = 1400 where slug = 'side-zip-loafer'`; await p3.locator('[data-place-order]').click(); await p3.getByText('changed while you were checking out').waitFor(); await p3.waitForFunction(() => document.querySelector('[data-total]').textContent.includes('1,480')); ok(true, 'price change is shown before ordering'); await sql`update products set price = 1320 where slug = 'side-zip-loafer'`
    // the last one, two buyers at the same moment
    await sql`update variants set stock = 1 where id = ${v.id}`; const buyers = await Promise.all(['01611111111', '01622222222'].map(async (phone) => { const b = await visitor(); await addToBag(b, 'woven-knot-clutch', { color: 'Black' }); await go(b, '/checkout'); await fill(b, { phone }); return b }))
    await Promise.all(buyers.map((b) => b.locator('[data-place-order]').click())); await Promise.all(buyers.map((b) => Promise.race([b.waitForURL(/\/order\//), b.getByText('Please update your bag').waitFor()])))
    eq((await sql`select 1 from orders where phone in ('01611111111','01622222222')`).length, 1, 'two buyers, one left: one order'); eq((await row(sql`select stock from variants where id = ${v.id}`)).stock, 0, 'stock reaches zero, never below')
    await go(p2, '/product/woven-knot-clutch?color=Black'); ok(await p2.locator('main').getByRole('button', { name: 'Add to bag' }).first().isDisabled(), 'sold out colour cannot be added'); await sql`update variants set stock = null where id = ${v.id}`
    const j = await (await fetch(BASE + '/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ variantId: v.id, qty: -5 }] }) })).text(); ok(!/"total":-/.test(j), 'negative quantity refused', j.slice(0, 100))
  },
  async payments() {
    const buy = async (method, phone, mode, btn = '#ok') => { const p = await visitor(); await addToBag(p, 'classic-panjabi', { size: 'L' }); await go(p, '/checkout'); await fill(p, { method, phone }); gw.next = mode; await p.locator('[data-place-order]').click(); await p.waitForURL(/4100\/pay/); const before = await row(sql`select * from orders where phone = ${phone}`); ok(before.payment_status === 'unpaid', `${method}: not paid while customer is at the gateway`); await p.click(btn); await p.waitForURL(/\/order\//); return [p, await row(sql`select * from orders where phone = ${phone}`), await p.locator('main').innerText()] }
    let [p, o, t] = await buy('bkash', '01711110001', 'pay'); eq(o.payment_status, 'paid', 'bKash: paid after the gateway confirms'); ok(/Thank you/.test(t), 'bKash: success page')
    ;[p, o, t] = await buy('bkash', '01711110002', 'pay', '#no'); eq(o.payment_status, 'failed', 'bKash: cancelled is not paid'); ok(/waiting for payment/.test(t), 'cancelled page says so')
    gw.next = 'pay'; await p.getByRole('button', { name: 'Pay now' }).click(); await p.waitForURL(/4100\/pay/); await p.click('#ok'); await p.waitForURL(/\/order\//); eq((await order(o.number)).payment_status, 'paid', 'bKash: paying again works')
    ;[p, o] = await buy('bkash', '01711110003', 'unpaid'); eq(o.payment_status, 'failed', 'bKash: a forged "success" return is not believed')
    await p.getByRole('button', { name: 'Pay on delivery instead' }).click(); await p.waitForFunction(() => /ready for the courier/.test(document.querySelector('main').innerText)); eq((await order(o.number)).payment_method, 'cod', 'can switch to cash on delivery')
    ;[p, o] = await buy('bkash', '01711110004', 'underpay'); eq(o.payment_status, 'failed', 'bKash: wrong amount is not accepted')
    ;[p, o] = await buy('sslcommerz', '01711110005', 'pay'); eq(o.payment_status, 'paid', 'SSLCommerz: paid after validation')
    ;[p, o] = await buy('sslcommerz', '01711110006', 'unpaid'); eq(o.payment_status, 'failed', 'SSLCommerz: forged validation id refused')
    ;[p, o] = await buy('sslcommerz', '01711110007', 'underpay'); eq(o.payment_status, 'failed', 'SSLCommerz: wrong amount refused')
    ;[p, o] = await buy('sslcommerz', '01711110008', 'pay', '#no'); eq(o.payment_status, 'failed', 'SSLCommerz: failed is not paid')
    const last = [...gw.ssl].at(-1), post = (b) => fetch(BASE + '/api/pay/sslcommerz?r=ipn', { method: 'POST', body: new URLSearchParams(b) }); await post({ tran_id: last[0], val_id: 'fake', status: 'VALID' }); eq((await order(o.number)).payment_status, 'failed', 'forged IPN refused'); await post({ tran_id: last[0], val_id: last[1].val }); eq((await order(o.number)).payment_status, 'paid', 'genuine late IPN settles the order')
    await fetch(BASE + '/api/pay/bkash?paymentID=unknown&status=success', { redirect: 'manual' }); eq((await sql`select 1 from orders where payment_status = 'paid' and phone like '0171111%'`).length, 4, 'exactly the genuine payments are marked paid')
  },
  async account() {
    const p = await visitor(); await go(p, '/account'); const form = p.locator('form').filter({ has: p.locator('[name=name]') })
    if (!(await form.count())) await p.getByText('Create account').first().click()
    const reg = p.locator('form').filter({ has: p.locator('[name=name]') }); await reg.locator('[name=name]').fill('Test Buyer'); await reg.locator('[name=phone]').fill('01733333333'); await reg.locator('[name=password]').fill('short'); await reg.locator('button').click(); await p.getByText('Use at least 8 characters').waitFor(); await reg.locator('[name=password]').fill('longenough1'); await reg.locator('button').click(); await p.getByRole('heading', { name: 'Hello, Test' }).waitFor(); ok(true, 'register')
    const c = (await p.context().cookies()).find((x) => x.name === 'al_session'); ok(c?.httpOnly && c.sameSite === 'Lax', 'session cookie is protected'); ok(!(await row(sql`select 1 from sessions where token_hash = ${c.value}`)), 'session token is stored hashed')
    await addToBag(p, 'side-zip-loafer', { size: '42' }); await go(p, '/checkout'); eq(await p.inputValue('[name=name]'), 'Test Buyer', 'checkout is prefilled'); await fill(p, { phone: '01733333333', name: 'Test Buyer' }); const n = await place(p); await go(p, '/account'); ok((await p.locator('main').innerText()).includes(n), 'order appears in the account')
    const r = await p.goto('/admin'); ok(p.url().includes('/admin/login'), 'a customer cannot open admin', r.status()); await go(p, '/account'); await p.getByRole('button', { name: /Sign out/ }).click(); await p.waitForURL(BASE + '/'); ok(!(await p.context().cookies()).some((x) => x.name === 'al_session'), 'sign out')
    const q = await visitor(); await go(q, '/account'); const l = q.locator('form').filter({ has: q.locator('[name=password]') }).filter({ hasNot: q.locator('[name=name]') }).first(); await l.locator('[name=phone]').fill('01733333333'); await l.locator('[name=password]').fill('wrongwrong'); await l.locator('button').click(); await q.getByText('do not match').waitFor(); await l.locator('[name=password]').fill('longenough1'); await l.locator('button').click(); await q.getByRole('heading', { name: 'Hello, Test' }).waitFor(); ok(true, 'sign in, after a wrong password')
  },
  async admin() {
    for (const u of ['', '/orders', '/orders/1', '/products', '/products/1', '/products/new', '/categories', '/offers', '/customers', '/reviews', '/banners', '/pages', '/settings', '/export/orders', '/export/subscribers']) { const r = await fetch(BASE + '/admin' + u, { redirect: 'manual' }), b = await r.text(); ok([303, 307, 308].includes(r.status) && r.headers.get('location')?.includes('/admin/login'), `signed out: /admin${u} is closed`, r.status + b.slice(0, 80)) }
    const a = await signIn(); let act = null; a.on('request', (r) => { if (r.method() === 'POST' && r.headers()['next-action']) act = r })
    // new product, two photos, colours, sizes, stock
    await a.goto('/admin/products/new'); await a.fill('[name=name]', 'Test Tote'); await a.selectOption('[name=category_id]', { label: 'Ladies Bags' }); await a.fill('[name=price]', '1500'); await a.selectOption('[name=status]', 'active')
    await a.getByRole('button', { name: 'Save product' }).click(); await a.getByText('Add at least one photo before publishing').waitFor(); ok(true, 'cannot publish without a photo')
    const big = await sharp({ create: { width: 4200, height: 5200, channels: 3, background: '#a33' } }).jpeg().toBuffer(), blue = await sharp({ create: { width: 900, height: 1100, channels: 3, background: '#33a' } }).png().toBuffer()
    await a.setInputFiles('[data-upload]', [{ name: 'red.jpg', mimeType: 'image/jpeg', buffer: big }, { name: 'blue.png', mimeType: 'image/png', buffer: blue }, { name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<script>') }]); await a.locator('[data-photo]').nth(1).waitFor(); await a.getByText('is not an image we can read').waitFor(); ok(true, 'several photos upload; a fake one is refused')
    for (const [i, c] of ['Red', 'Blue'].entries()) { await a.getByRole('button', { name: 'Add a colour' }).click(); await a.getByLabel(`Name of colour ${i + 1}`).fill(c); await a.getByLabel(`Filter group for colour ${i + 1}`).selectOption(c); await a.getByLabel(`Colour shown in photo ${i + 1}`).selectOption({ label: c }) }
    await a.fill('[name=sizes]', 'S, M'); await a.getByLabel('Stock of Red, size S').fill('3'); await a.getByRole('button', { name: 'Save product' }).click(); await a.waitForURL(/products\/\d+$/)
    const id = Number(a.url().split('/').pop()), pr = await row(sql`select * from products where id = ${id}`); ok(pr.slug === 'test-tote' && pr.price === 1500, 'product saved'); const vs = await sql`select * from variants where product_id = ${id} order by sort`; ok(vs.length === 4 && vs[0].stock === 3 && vs[1].stock === null, 'options and stock saved', JSON.stringify(vs)); const im = await sql`select * from product_images where product_id = ${id} order by sort`; ok(im.length === 2 && im[0].color === 'Red' && im[0].url.startsWith('/media/') && im[0].width <= 1600, 'photos saved, resized and linked to colours', JSON.stringify(im))
    const s = await visitor(); await addToBag(s, 'test-tote', { color: 'Red', size: 'S' }); await go(s, '/checkout'); await fill(s, { phone: '01755555551' }); const n1 = await place(s); eq((await row(sql`select stock from variants where id = ${vs[0].id}`)).stock, 2, 'selling takes stock')
    // editing: the page was opened before a sale, so the difference is applied, not the old number
    await a.reload(); await a.getByLabel('Stock of Red, size S').fill('12'); await sql`update variants set stock = 1 where id = ${vs[0].id}`; await a.getByLabel('Name of colour 1').fill('Crimson'); await a.fill('[name=price]', '1600'); await a.fill('[name=compare_at]', '1550'); await a.getByRole('button', { name: 'Save product' }).click(); await a.getByText('must be higher than the current price').waitFor(); ok(true, 'a false previous price is refused'); await a.fill('[name=compare_at]', ''); await a.getByRole('button', { name: 'Save product' }).click(); await a.getByText('Saved', { exact: true }).waitFor()
    const e = await row(sql`select stock, color from variants where id = ${vs[0].id}`); ok(e.stock === 11 && e.color === 'Crimson', 'stock edit respects a sale made meanwhile; rename keeps the option', JSON.stringify(e))
    await a.goto('/admin/products?q=test tote'); await a.fill('li [name=price]', '1700'); await a.locator('main li form button').click(); await a.locator('main li').getByText('Saved').waitFor(); eq((await row(sql`select price from products where id = ${id}`)).price, 1700, 'quick price change')
    await a.goto(`/admin/products/${id}`); await a.getByLabel('Own price of Crimson, size M').fill('1900'); await a.getByRole('button', { name: 'Save product' }).click(); await a.getByText('Saved', { exact: true }).waitFor(); { const r = await row(sql`select price, max_price from product_prices where product_id = ${id}`); ok(r.price === 1700 && r.max_price === 1900, 'an option can have its own price', JSON.stringify(r)) }
    // offer and coupon
    await a.goto('/admin/offers'); await a.getByText('Add an offer').click(); await a.fill('[name=name]', 'Test offer'); await a.fill('[name=percent]', '20'); await a.selectOption('[name=category_id]', { label: 'Ladies Bags' }); await a.getByRole('button', { name: 'Add offer' }).click(); await a.getByText('Test offer: 20% off Ladies Bags').waitFor(); ok((await (await fetch(BASE + '/product/test-tote')).text()).includes('1,360'), 'offer lowers the price in the shop'); await a.getByRole('button', { name: 'Turn off' }).first().click(); await a.getByRole('button', { name: 'Turn on' }).first().waitFor(); ok(!(await (await fetch(BASE + '/product/test-tote')).text()).includes('1,360'), 'turning an offer off restores it')
    await a.getByText('Add a coupon').click(); await a.fill('[name=code]', 'eid50'); await a.selectOption('[name=kind]', 'fixed'); await a.fill('[name=value]', '50'); await a.getByRole('button', { name: 'Add coupon' }).click(); await a.getByText('EID50').first().waitFor(); ok(true, 'coupon added')
    // orders
    const o1 = await order(n1), move = async (oid, st, note = '') => { await a.goto(`/admin/orders/${oid}`); await a.selectOption('[name=status]', st); await a.fill('[name=note]', note); await a.getByRole('button', { name: 'Update order' }).click(); await a.waitForFunction((l) => document.querySelector('[data-status]').textContent === l, { confirmed: 'Confirmed', packed: 'Packed', shipped: 'With the courier', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' }[st]) }
    await a.goto(`/admin/orders?q=${n1}`); await a.getByText(n1).click(); await a.waitForURL(/orders\/\d+/); for (const st of ['confirmed', 'packed']) await move(o1.id, st); await move(o1.id, 'shipped', 'Courier code 123'); await go(s, `/order/${o1.token}`); ok((await s.locator('main').innerText()).includes('Courier code 123'), 'customer sees status and courier note'); ok(!(await s.getByText('Write a review').count()), 'no review before delivery'); await move(o1.id, 'delivered')
    a.on('dialog', (d) => d.accept()); await a.getByRole('button', { name: 'Cash received' }).click(); await a.waitForFunction(() => document.querySelector('[data-pay]').textContent === 'Paid'); eq((await order(n1)).payment_status, 'paid', 'cash recorded')
    // review: only now, and public only after approval
    await s.reload(); await s.getByText('Write a review').click(); await s.locator('label', { hasText: /^5$/ }).click(); await s.fill('[name=body]', 'Lovely bag, honest test.'); await s.getByRole('button', { name: 'Send review' }).click(); await s.getByText('will appear once').waitFor(); ok(!(await (await fetch(BASE + '/product/test-tote')).text()).includes('honest test'), 'review waits for approval'); await a.goto('/admin/reviews'); await a.getByRole('button', { name: 'Approve' }).click(); await a.getByText('Public.').waitFor(); const ph = await (await fetch(BASE + '/product/test-tote')).text(); ok(ph.includes('honest test') && ph.includes('aggregateRating'), 'approved review and its schema are public')
    // cancel puts stock back
    await addToBag(s, 'test-tote', { color: 'Crimson', size: 'S' }); await go(s, '/checkout'); await fill(s, { phone: '01755555552' }); const n2 = await place(s), o2 = await order(n2); const mid = (await row(sql`select stock from variants where id = ${vs[0].id}`)).stock; await move(o2.id, 'cancelled'); eq((await row(sql`select stock from variants where id = ${vs[0].id}`)).stock, mid + 1, 'cancelling returns stock')
    // manual bKash number
    await a.goto('/admin/settings'); await a.fill('[name=nagad_number]', '01712345678'); await a.getByRole('button', { name: 'Save payments' }).click(); await a.locator('#payments').getByText('Saved').waitFor(); await addToBag(s, 'classic-panjabi', { size: 'M' }); await go(s, '/checkout'); await fill(s, { phone: '01755555553', method: 'nagad_manual' }); await s.fill('[name=trxId]', 'abc'); await s.locator('[data-place-order]').click(); await s.locator('#e-trxId').waitFor(); await s.fill('[name=trxId]', 'NGD12345XY'); const n3 = await place(s), o3 = await order(n3); eq(o3.payment_status, 'awaiting_verification', 'manual payment waits for a person'); await a.goto(`/admin/orders/${o3.id}`); await a.getByRole('button', { name: 'Money received' }).click(); await a.waitForFunction(() => document.querySelector('[data-pay]').textContent === 'Paid'); ok(true, 'admin accepts a checked payment')
    await addToBag(s, 'classic-panjabi', { size: 'M' }); await go(s, '/checkout'); await fill(s, { phone: '01755555554', method: 'nagad_manual' }); await s.fill('[name=trxId]', 'NGD12345XY'); await s.locator('[data-place-order]').click(); await s.getByText('already used on another order').waitFor(); ok(true, 'a transaction ID works once')
    // delivery, category, banner, page
    await a.goto('/admin/settings'); await a.fill('[name=inside_dhaka]', '70'); await a.fill('[name=outside_dhaka]', 'abc'); await a.getByRole('button', { name: 'Save delivery' }).click(); await a.getByText('must be a whole number').waitFor(); eq(await a.inputValue('[name=inside_dhaka]'), '70', 'admin forms keep what was typed'); await a.fill('[name=outside_dhaka]', '130'); await a.getByRole('button', { name: 'Save delivery' }).click(); await a.locator('#delivery').getByText('Saved').waitFor(); ok((await (await fetch(BASE + '/info/delivery')).text()).includes('130'), 'new delivery charge reaches the policy page'); await sql`update settings set value = value || '{"inside_dhaka":80,"outside_dhaka":150}' where key = 'delivery'`
    await a.goto('/admin/categories'); await a.locator('form').last().locator('[name=name]').fill('Test Watches'); await a.getByRole('button', { name: 'Add category' }).click(); await a.getByText('Test Watches').first().waitFor(); eq((await fetch(BASE + '/shop/test-watches')).status, 200, 'new category has a page'); await a.goto('/admin/banners'); await a.getByRole('button', { name: 'Turn off' }).first().click(); await a.getByRole('button', { name: 'Turn on' }).first().waitFor(); ok(!(await (await fetch(BASE + '/')).text()).includes('Coral, in full bloom'), 'banner switched off'); await a.goto('/admin/pages'); await a.locator('summary').first().click(); await a.locator('main form').first().locator('[name=body]').fill('## Hello\n<script>alert(1)</script> text'); await a.locator('main form').first().getByRole('button').click(); await a.locator('main form').first().getByText('Saved').waitFor(); const slug = (await row(sql`select slug from pages order by updated_at desc limit 1`)).slug; ok(!(await (await fetch(`${BASE}/info/${slug}`)).text()).includes('<script>alert(1)'), 'page text is escaped')
    await a.goto('/admin'); const sum = await row(sql`select coalesce(sum(subtotal - discount),0)::int as v from orders where status in ('confirmed','packed','shipped','delivered')`); eq(await a.locator('[data-sales]').innerText(), '৳' + sum.v.toLocaleString('en-IN'), 'sales report equals the orders'); const csv = await a.evaluate(() => fetch('/admin/export/orders').then((r) => r.text())); ok(csv.includes(n1) && csv.includes('Test Tote'), 'orders export')
    await a.goto(`/admin/products/${id}`); await a.getByRole('button', { name: 'Delete product' }).click(); await a.getByText('on past orders').waitFor(); ok(true, 'a sold product cannot be deleted')
    // replay the last admin action without the admin cookie
    const h = { ...act.headers() }; delete h.cookie; delete h['content-length']; await a.goto('/admin/products?q=test tote'); await a.fill('li [name=price]', '1'); const w = a.waitForRequest((r) => r.method() === 'POST'); await a.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue())); await a.locator('main li form button').click().catch(() => {}); const rq = await w, hh = { ...rq.headers() }; delete hh.cookie; delete hh['content-length']; const rr = await fetch(rq.url(), { method: 'POST', headers: { ...hh, origin: BASE }, body: rq.postDataBuffer(), redirect: 'manual' }); eq((await row(sql`select price from products where id = ${id}`)).price, 1700, `admin action without a session changes nothing (HTTP ${rr.status})`)
    return a
  },
  async layout() {
    const pages = ['/', '/shop', '/shop/mens-shoes', '/shop/attar-perfumes', '/product/woven-knot-clutch', '/product/emerald-lattice-three-piece', '/product/textured-panjabi', '/bag', '/checkout', '/wishlist', '/account', '/track', '/contact', '/info/returns']
    const axe = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8')
    await Promise.all([360, 768, 1440].map(async (w) => { const p = await visitor({ viewport: { width: w, height: 800 }, ...(w < 700 && { isMobile: true, hasTouch: true }) }); await addToBag(p, 'side-zip-loafer', { size: '40' })
      for (const u of pages) { await go(p, u); const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(o <= 0, `no sideways scroll on ${u} at ${w}`, o)
        if (w !== 768) { await p.evaluate(axe); const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0].target} ${v.nodes[0].any[0]?.message ?? ''}`))); ok(!r.length, `accessibility on ${u} at ${w}`, '\n      ' + r.join('\n      ')) } }
      if (w === 360) { await go(p, '/product/side-zip-loafer'); await p.evaluate(() => scrollTo(0, 2400)); await p.waitForTimeout(500); ok(await p.locator('[data-sticky-buy]').evaluate((e) => !e.inert && e.getBoundingClientRect().bottom <= innerHeight + 1), 'sticky add to bag on phones'); await p.getByRole('button', { name: 'Open menu' }).click(); ok(await p.locator('dialog[open] nav').first().isVisible(), 'mobile menu opens'); await p.locator('dialog[open]').getByRole('link', { name: "Men's Panjabi" }).click(); await p.waitForURL(/mens-panjabi/); ok(true, 'mobile menu navigates') } }))
  },
}
const want = process.argv.slice(2), t0 = Date.now()
const clear = setInterval(() => sql`delete from rate_limits`.catch(() => {}), 1500)
const run = (names) => Promise.all(names.filter((n) => !want.length || want.includes(n)).map(async (n) => { const t = Date.now(); try { await suites[n]() } catch (e) { ok(false, `${n} stopped`, String(e.message).slice(0, 600) + '\n' + (e.stack.match(/e2e\.mjs:\d+:\d+/)?.[0] ?? '')) } console.log(`${n} ${((Date.now() - t) / 1000).toFixed(0)}s`) }))
await run(['links', 'pictures', 'browse', 'checkout', 'account']); await run(['payments', 'layout']); await run(['admin'])
if (!want.length || want.includes('checkout')) {
  await sql`update settings set value = value || '{"inside_dhaka":0,"outside_dhaka":0,"free_over":null}' where key = 'delivery'`
  const p = await visitor(); await addToBag(p, 'side-zip-loafer', { size: '42' }); ok(/Free/.test(await p.locator('dialog[open]').innerText()), 'free delivery shows in the bag before a district is chosen')
  await go(p, '/checkout'); await fill(p, { phone: '01912345678', district: 'Sylhet' }); const o = await row(sql`select o.delivery, o.total, o.subtotal from orders o where o.number = ${await place(p)}`); ok(o.delivery === 0 && o.total === o.subtotal, 'free delivery order')
}
clearInterval(clear)
// the admin suite cuts one request on purpose, to replay it without a session
for (const e of new Set(errors)) if (!/admin\/products\?q=test%20tote Failed to fetch$/.test(e)) ok(false, 'browser error', e)
if (/⨯|Error:/.test(log)) { ok(false, 'server log is clean', log.match(/.*(⨯|Error:).*/g).slice(0, 6).join('\n')) }
await browser.close(); server.kill(); mock.close(); await sql.end()
for (const f of existsSync('uploads') ? readdirSync('uploads') : []) if (!uploadsBefore.has(f)) rmSync('uploads/' + f)
console.log(`\n${pass} passed, ${failed.length} failed in ${((Date.now() - t0) / 1000).toFixed(0)}s`); process.exit(failed.length ? 1 : 0)
