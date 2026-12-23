# Ameera Luxe

The Ameera Luxe online shop: storefront, checkout and shop admin. Next.js 16, TypeScript, Tailwind CSS 4, Three.js (React Three Fiber) and PostgreSQL.

This folder is a separate project from the rest of the repository. Run every command from inside `ameera-luxe`.

## Run it on a computer

You need Node 20.9 or newer and a PostgreSQL 15+ database.

```bash
npm install
cp .env.example .env.local     # then put your DATABASE_URL in it
npm run db:migrate
npm run db:seed                # adds the 73 products, pages and settings; safe to run again
npm run admin:create -- 01XXXXXXXXX "Your name"
npm run build && npm start     # or: npm run dev
```

The shop is at http://localhost:3000 and the admin at http://localhost:3000/admin.

## Put it online (Vercel and Supabase)

No commands are needed.

1. **Supabase:** create a project in the Mumbai region (`vercel.json` runs the shop there too). In SQL Editor, paste all of `db/setup.sql` and press Run.
2. Under Storage, make a **public** bucket called `products`.
3. Press Connect and copy the *Transaction pooler* address (port 6543). Put your database password in place of `[YOUR-PASSWORD]`.
4. **Vercel:** import the repository and set **Root Directory** to `ameera-luxe`.
5. Add these variables: `DATABASE_URL` (step 3), `SUPABASE_URL` (`https://<project>.supabase.co`) and `SUPABASE_SERVICE_ROLE_KEY` (the secret key, `sb_secret_...`, from Settings, API Keys). Deploy.
6. In Settings, Environments, Production, Branch Tracking, choose the branch that holds this folder, if it is not `main`. Redeploy.
7. Create an account in the shop, then make it the admin in Supabase's SQL Editor: `update users set role = 'admin' where phone = '01XXXXXXXXX';`
8. Sign in at `/admin` and work through **Before you open**.
9. Add your domain, set `SITE_URL` to it (for example `https://ameeraluxecom.com`) and redeploy.
10. Submit `https://your-domain/sitemap.xml` in Google Search Console.

`db/setup.sql` is made by `scripts/setup-file.mjs`. Make it again after changing a migration or the catalogue. For a database that is already in use, run `npm run db:migrate` instead.

On an ordinary server you can leave the Supabase variables out. Uploads are then kept in `./uploads`, which you must back up. Put the shop behind a proxy that sets `X-Forwarded-For` itself, because sign-in and order limits use that address.

## Payments

| Method | Switched on by |
| --- | --- |
| Cash on delivery | Admin, Settings. On by default. |
| bKash or Nagad Send Money, checked by hand | Entering your number in Admin, Settings |
| bKash checkout | The four `BKASH_` variables, from your merchant account |
| Cards, Nagad, Rocket and more | `SSLCZ_STORE_ID` and `SSLCZ_STORE_PASSWORD`, from SSLCommerz |

Customers only see methods that are ready. An online order becomes *paid* only after the shop's server has asked the gateway and received the right amount. The gateways were tested against stand-ins in `tests/mock-gateways.mjs`, so make one real sandbox payment with each before switching it on. For sandboxes set `BKASH_BASE_URL=https://tokenized.sandbox.bka.sh/v1.2.0-beta` or `SSLCZ_BASE_URL=https://sandbox.sslcommerz.com`. In SSLCommerz, set the IPN address to `https://your-domain/api/pay/sslcommerz?r=ipn`.

## Tests

```bash
npm run build
TEST_DATABASE_URL=postgres://user:password@localhost:5432/ameera_test npm run test:e2e
```

The tests **erase the database they use**, so its name must end in `_test`. They need Playwright: install it, or point `PLAYWRIGHT_FROM` at a folder that has it.

## Where things are

| Folder | What |
| --- | --- |
| `src/app/(store)` | Shop pages and customer actions |
| `src/app/admin` | Admin pages and actions. Every one checks for an admin session. |
| `src/lib/orders.ts` | Prices, stock, coupons and orders. The browser is never trusted with a price. |
| `src/lib/payments` | bKash and SSLCommerz |
| `src/components/three` | 3D scenes. Still pictures are shown when 3D is not suitable. |
| `db/migrations`, `data` | Database schema, starting catalogue |

`npm run models:build` rebuilds the 3D models. `scripts/render-posters.mjs` photographs the running scenes for the still pictures.

## About the starting catalogue

73 products: 68 from the supplied photos and 5 attars from ameeraluxecom.com.

**Taken from ameeraluxecom.com** (December 2026)

- The attars, their photos and the price of each bottle size.
- Prices for 13 pieces whose photos had none: the nine suits, the quilted vanity bag, the half-moon bag, the doodle tote and the canvas sling.
- The suits are unstitched fabric, with the maker, design number and fabrics. The pistachio one has no trouser, so it is listed as a two piece.
- Panjabi sizes (M to XXL) with the size chart, and shoe sizes 40 to 44. The size chart gives no unit; it is listed as inches.
- Free delivery nationwide, confirmed by the owner. It can be changed in Admin, Settings.

**Still to confirm**

- 9 products have no price and show "Price on request".
- These prices differ between the supplied photos and the old site. The shop uses the photo price.

| Product | Photo | Old site |
| --- | --- | --- |
| Croc-Embossed Satchel Set | 2,450 | 2,350 |
| Patterned Tote Set | 2,450 | 2,499 |
| Wide-Strap Crossbody | 1,599 | 1,299 |
| Scarf-Handle Bucket Bag | 1,320 | 1,399 |
| Heritage Panel Tote | 2,499 | 2,299 |
| Toile Flap Satchel | 1,599 | 1,699 |
| Brocade Kiss-Lock Bag | 1,499 | 1,299 |
| Knot Phone Pouch | 399 | 299 |
| Wave-Sole Runner | 949 | 1,399 |
| Mesh Flow Runner | 1,799 | 1,399 |
| Woven-Trim Court Sneaker | 1,699 | 1,399 |
| Flame-Line Trainer | 1,199 | 1,399 |
| Retro Panel Trainer | 1,649 | 1,699 |
| Lace Runner, Black & White | 1,299 | 1,150 |

- Stock is "not counted" until you enter it.
- The policy pages are drafts to read and approve.

**Not listed**, because the photos or names use other companies' trademarks or signature patterns: Coach-pattern bags, Celine and YSL logo bags, Louis Vuitton style check and embossed bags, Prada and Chanel style hair clips, Hello Kitty bags, Puma style, Gucci bee, Burberry check and polo-horse sneakers, and the attars named Dunhill Brown and Paris Hilton.

The suit photos are the makers' campaign pictures. Use them only with permission.
