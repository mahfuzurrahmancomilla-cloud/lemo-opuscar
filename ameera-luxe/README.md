# Ameera Luxe

The Ameera Luxe online shop: storefront, checkout and shop admin. Next.js 16, TypeScript, Tailwind CSS 4, Three.js (React Three Fiber) and PostgreSQL.

This folder is a separate project from the rest of the repository. Run every command from inside `ameera-luxe`.

## Run it on a computer

You need Node 20.9 or newer and a PostgreSQL 15+ database.

```bash
npm install
cp .env.example .env.local     # then put your DATABASE_URL in it
npm run db:migrate
npm run db:seed                # adds the 68 products, pages and settings; safe to run again
npm run admin:create -- 01XXXXXXXXX "Your name"
npm run build && npm start     # or: npm run dev
```

The shop is at http://localhost:3000 and the admin at http://localhost:3000/admin.

## Put it online (Vercel and Supabase)

1. Create a Supabase project. Under Storage, make a **public** bucket called `products`.
2. Copy the *Transaction pooler* connection string into `DATABASE_URL` in `.env.local`, then run `db:migrate`, `db:seed` and `admin:create` as above.
3. In Vercel, import the repository and set **Root Directory** to `ameera-luxe`.
4. Add these variables in Vercel: `DATABASE_URL`, `SITE_URL` (for example `https://ameeraluxecom.com`), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
5. Deploy, connect the domain, sign in at `/admin` and work through **Before you open**.
6. Submit `https://your-domain/sitemap.xml` in Google Search Console.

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

- Prices come from the numbers printed on the supplied photos. The croc top-handle bag (৳4,500) took its price from the file name. 22 products had no price and show "Price on request".
- The black and white Lace Runner is ৳1,299 and the black and red one ৳1,799 in the photos, so they are two products.
- Sizes (S to XXL, 39 to 44) and delivery charges (৳80 and ৳150) are starting values to confirm. Stock is "not counted" until you enter it.
- The policy pages are drafts to read and approve.
- **Not listed**, because the photos show other companies' trademarks or signature patterns: Coach-pattern bags, Celine and YSL logo bags, Louis Vuitton style check and embossed bags, Prada and Chanel style hair clips, Hello Kitty bags, Puma style, Gucci bee, Burberry check and polo-horse sneakers.
- Several three piece photos look like brand campaign pictures. Use them only with permission.
- No perfume or attar photos were supplied, so that category is empty. The 3D bottles are display models and say so.
