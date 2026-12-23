-- Ameera Luxe: the complete starting database. Paste all of it into Supabase > SQL Editor and press Run, once.
-- It runs as one step: if anything fails, nothing is changed. Made by scripts/setup-file.mjs.
begin;
create table _migrations (name text primary key, applied_at timestamptz not null default now());
alter table _migrations enable row level security;

-- 001_init.sql
-- Ameera Luxe store schema. Prices are whole Bangladeshi Taka (BDT).
create table settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

create table categories (
  id serial primary key, slug text not null unique, name text not null, description text not null default '',
  image text, sort int not null default 0, active boolean not null default true
);

create table products (
  id serial primary key, slug text not null unique, name text not null,
  category_id int not null references categories(id), type text not null default '',
  description text not null default '', details text not null default '',
  price int check (price > 0),                -- null = "price on request", cannot be bought online
  compare_at int check (compare_at > 0),      -- genuine previous price, entered by the shop
  size_note text not null default '',
  status text not null default 'draft' check (status in ('draft','active','archived')),
  featured boolean not null default false, signature boolean not null default false,
  is_placeholder boolean not null default false,
  model_url text, meta_title text, meta_description text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index products_category_idx on products(category_id) where status = 'active';

create table variants (
  id serial primary key, product_id int not null references products(id) on delete cascade,
  color text, color_hex text, color_family text, size text, sku text,
  stock int check (stock >= 0),               -- null = stock not tracked, confirmed by phone
  active boolean not null default true, sort int not null default 0,
  unique nulls not distinct (product_id, color, size)
);
create index variants_product_idx on variants(product_id);

create table product_images (
  id serial primary key, product_id int not null references products(id) on delete cascade,
  url text not null, color text, alt text not null default '', width int not null, height int not null,
  cutout boolean not null default false, sort int not null default 0
);
create index product_images_product_idx on product_images(product_id, sort);

create table offers (
  id serial primary key, name text not null, percent int not null check (percent between 1 and 90),
  category_id int references categories(id) on delete cascade,   -- null = whole shop
  starts_at timestamptz, ends_at timestamptz, active boolean not null default true
);

create table coupons (
  id serial primary key, code text not null unique check (code = upper(code)),
  kind text not null check (kind in ('percent','fixed','free_delivery')), value int not null default 0 check (value >= 0),
  min_subtotal int not null default 0, max_discount int, usage_limit int, used_count int not null default 0,
  starts_at timestamptz, ends_at timestamptz, active boolean not null default true,
  check (kind <> 'percent' or value between 1 and 90)
);

-- The one place an effective price is computed: best running offer wins.
create view product_prices as
select p.id as product_id,
  case when o.pct is null then p.price else greatest(1, round(p.price * (100 - o.pct) / 100.0))::int end as price,
  case when o.pct is null then case when p.compare_at > p.price then p.compare_at end else p.price end as was_price
from products p left join lateral (
  select max(percent) as pct from offers o
  where o.active and (o.category_id is null or o.category_id = p.category_id)
    and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())
) o on true;

create table users (
  id serial primary key, role text not null default 'customer' check (role in ('customer','admin')),
  name text not null, phone text not null unique, email text, password_hash text not null,
  created_at timestamptz not null default now()
);
create table sessions (token_hash text primary key, user_id int not null references users(id) on delete cascade, expires_at timestamptz not null);
create table wishlist_items (user_id int references users(id) on delete cascade, product_id int references products(id) on delete cascade, primary key (user_id, product_id));

create table orders (
  id serial primary key, number text not null unique, token text not null unique, idempotency_key text unique,
  user_id int references users(id) on delete set null,
  name text not null, phone text not null, district text not null, area text not null, address text not null, notes text not null default '',
  zone text not null check (zone in ('inside_dhaka','outside_dhaka')),
  subtotal int not null, discount int not null default 0, delivery int not null, total int not null check (total >= 0),
  coupon_code text,
  payment_method text not null check (payment_method in ('cod','bkash','sslcommerz','bkash_manual','nagad_manual')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','awaiting_verification','paid','failed','refunded')),
  status text not null default 'pending' check (status in ('pending','confirmed','packed','shipped','delivered','cancelled','returned')),
  created_at timestamptz not null default now()
);
create index orders_created_idx on orders(created_at desc);
create index orders_phone_idx on orders(phone);

create table order_items (
  id serial primary key, order_id int not null references orders(id) on delete cascade,
  product_id int references products(id) on delete set null, variant_id int references variants(id) on delete set null,
  name text not null, slug text not null, color text, size text, image text, price int not null, qty int not null check (qty > 0),
  stock_taken boolean not null default false
);
create index order_items_order_idx on order_items(order_id);
create index order_items_product_idx on order_items(product_id);

create table order_events (id serial primary key, order_id int not null references orders(id) on delete cascade, status text not null, note text not null default '', created_at timestamptz not null default now());

create table payments (
  id serial primary key, order_id int not null references orders(id) on delete cascade, provider text not null,
  provider_ref text, trx_id text, amount int not null,
  status text not null default 'initiated' check (status in ('initiated','submitted','succeeded','failed','cancelled')),
  raw jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index payments_trx_idx on payments(provider, trx_id) where trx_id is not null;

create table reviews (
  id serial primary key, order_item_id int not null unique references order_items(id) on delete cascade,
  product_id int not null references products(id) on delete cascade,
  name text not null, rating int not null check (rating between 1 and 5), body text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')), created_at timestamptz not null default now()
);
create table banners (
  id serial primary key, title text not null, subtitle text not null default '', cta text not null default '', href text not null default '/shop',
  image text not null, width int not null, height int not null, active boolean not null default true, sort int not null default 0
);
create table pages (slug text primary key, title text not null, body text not null, updated_at timestamptz not null default now());
create table subscribers (email text primary key, created_at timestamptz not null default now());
create table rate_limits (key text primary key, count int not null, reset_at timestamptz not null);

-- On Supabase the public schema is reachable through its REST API. RLS with no policies
-- closes that door; the app connects as the table owner and is unaffected.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = current_schema() loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
alter view product_prices set (security_invoker = true);

-- 002_option_prices.sql
-- A size or colour can have its own price, for example attar sold by the millilitre.
-- An empty price means the option uses the product's price.
alter table variants add column price int check (price > 0);

create view variant_prices with (security_invoker = true) as
select v.id as variant_id, v.product_id, v.active,
  case when o.pct is null then b.price else greatest(1, round(b.price * (100 - o.pct) / 100.0))::int end as price,
  case when o.pct is not null then b.price when v.price is null and p.compare_at > p.price then p.compare_at end as was_price
from variants v join products p on p.id = v.product_id
cross join lateral (select coalesce(v.price, p.price) as price) b
left join lateral (
  select max(percent) as pct from offers o
  where o.active and (o.category_id is null or o.category_id = p.category_id)
    and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())
) o on true;

-- The product's price is its cheapest option; max_price differs when options cost different amounts.
drop view product_prices;
create view product_prices with (security_invoker = true) as
select p.id as product_id, l.price, l.was_price, l.max_price
from products p left join lateral (
  select (array_agg(vp.price order by vp.price))[1] as price, (array_agg(vp.was_price order by vp.price))[1] as was_price, max(vp.price) as max_price
  from variant_prices vp where vp.product_id = p.id and vp.active and vp.price is not null
) l on true;

-- starting catalogue, pages and settings
INSERT INTO public._migrations VALUES
	('001_init.sql', '2026-12-23 06:59:18.682485+00'),
	('002_option_prices.sql', '2026-12-23 06:59:18.735379+00');
INSERT INTO public.banners VALUES
	(1, 'Coral, in full bloom', 'Blossom prints edged in warm coral.', 'See the three piece', '/product/coral-blossom-three-piece', '/products/coral-blossom-three-piece-2.webp', 1067, 1600, true, 0),
	(2, 'The emerald lattice', 'Tassel ties, a floral border, a printed dupatta.', 'See the three piece', '/product/emerald-lattice-three-piece', '/products/emerald-lattice-three-piece-1.webp', 1067, 1600, true, 1),
	(3, 'Indigo and air', 'A light paisley with a long, moving dupatta.', 'See the three piece', '/product/indigo-paisley-three-piece', '/products/indigo-paisley-three-piece-1.webp', 1067, 1600, true, 2);
INSERT INTO public.categories VALUES
	(1, 'ladies-bags', 'Ladies Bags', 'Structured satchels, soft shoulder bags and evening clutches.', '/products/woven-knot-clutch-2.webp', 0, true),
	(2, 'ladies-three-piece', 'Ladies Three Piece', 'Unstitched printed and embroidered suits, ready for your tailor.', '/products/emerald-lattice-three-piece-1.webp', 1, true),
	(3, 'attar-perfumes', 'Attar & Perfumes', 'Alcohol-free attar in small bottles, from 2 to 12 ml.', '/products/ajwah-attar-1.webp', 2, true),
	(4, 'mens-panjabi', 'Men''s Panjabi', 'Band collars, clean cuffs and a long, straight line.', '/products/textured-panjabi-4.webp', 3, true),
	(5, 'mens-shoes', 'Men''s Shoes', 'Loafers, sneakers and trail shoes.', '/products/side-zip-loafer-1.webp', 4, true),
	(6, 'fashion-accessories', 'Fashion Accessories', 'Hair claws, clips, backpacks and small finishing touches.', '/products/satin-polka-bow-claw-1.webp', 5, true);
INSERT INTO public.products VALUES
	(1, 'woven-knot-clutch', 'Woven Knot Clutch', 1, 'Clutch', 'A long, structured flap clutch in an all-over woven texture, closed with a sculpted gold-tone knot. Carry it by the slim top handle or wear it on the buckled strap.', '', 2099, NULL, '', 'active', true, true, false, NULL, NULL, NULL, '2026-12-23 06:59:18.841+00', '2026-12-23 06:59:18.828658+00'),
	(2, 'emerald-lattice-three-piece', 'Emerald Lattice Three Piece', 2, 'Three piece', 'An emerald three piece with a fine lattice pattern, a deep floral border, black tassel ties and a printed dupatta. Sold unstitched; the photos show it sewn.', 'Shirt: digital printed lawn
Dupatta: digital printed lawn
Trouser: dyed cambric
Unstitched fabric: your tailor sews it to your size
Made by Zellbury, Essential Unstitched, design 0877
Wash in cold water and iron on medium heat', 4999, NULL, '', 'active', true, true, false, NULL, NULL, NULL, '2026-12-23 06:58:18.853+00', '2026-12-23 06:59:18.828658+00'),
	(3, 'ajwah-attar', 'Ajwah Attar', 3, 'Attar', 'A fresh attar in the French style, for women and men. Its slim bottle has a gold crown for a cap.', 'Alcohol-free attar oil
Available in 2, 3, 6 and 12 ml bottles', 250, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:57:18.855+00', '2026-12-23 06:59:18.828658+00'),
	(4, 'textured-panjabi', 'Textured Panjabi', 4, 'Panjabi', 'A long, straight-cut panjabi in a textured fabric with a band collar, four-button placket and clean finished cuffs.', 'Chest and length in inches
M: 40 and 40
L: 42 and 42
XL: 44 and 44
XXL: 46 and 46', 2499, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:56:18.858+00', '2026-12-23 06:59:18.828658+00'),
	(5, 'side-zip-loafer', 'Side-Zip Loafer', 5, 'Loafer', 'A moccasin-stitched loafer with crinkled fabric panels, a toe cap and a side zip for an easy fit.', '', 1320, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:55:18.87+00', '2026-12-23 06:59:18.828658+00'),
	(6, 'croc-embossed-satchel-set', 'Croc-Embossed Satchel Set', 1, 'Handbag set', 'A structured satchel with a croc-embossed gloss finish and turn-lock front, supplied with a matching envelope pouch and card holder.', '', 2450, NULL, '', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:54:18.877+00', '2026-12-23 06:59:18.828658+00'),
	(7, 'coral-blossom-three-piece', 'Coral Blossom Three Piece', 2, 'Three piece', 'A cream kameez scattered with coral and yellow blossom, edged in a warm coral border, with a matching printed dupatta. Sold unstitched; the photos show it sewn.', 'Shirt: digital printed lawn
Dupatta: digital printed lawn
Trouser: dyed cambric
Unstitched fabric: your tailor sews it to your size
Made by Zellbury, Essential Unstitched, design 0563
Soak the fabric in water before stitching. Do not bleach', 2499, NULL, '', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:53:18.883+00', '2026-12-23 06:59:18.828658+00'),
	(8, 'mariym-attar', 'Mariym Attar', 3, 'Attar', 'An everyday attar for women and men, in a faceted bottle with a pierced gold cap.', 'Alcohol-free attar oil
Available in 2, 3, 6 and 12 ml bottles', 200, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:52:18.885+00', '2026-12-23 06:59:18.828658+00'),
	(9, 'woven-trim-court-sneaker', 'Woven-Trim Court Sneaker', 5, 'Sneaker', 'A low court sneaker with check panels and a colourful woven-pattern collar.', '', 1699, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:51:18.887+00', '2026-12-23 06:59:18.828658+00'),
	(10, 'satin-polka-bow-claw', 'Satin Polka Bow Claw', 6, 'Hair accessory', 'A statement hair claw with a satin-look polka-dot bow and pearl-look centre.', '', 899, NULL, '', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:50:18.893+00', '2026-12-23 06:59:18.828658+00'),
	(11, 'patterned-tote-set', 'Patterned Tote Set', 1, 'Handbag set', 'A roomy double-handle tote in a small repeat pattern with smooth contrast panels, supplied with a matching pouch and card holder.', '', 2450, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:49:18.894+00', '2026-12-23 06:59:18.828658+00'),
	(12, 'amber-folk-three-piece', 'Amber Folk Three Piece', 2, 'Three piece', 'Saturated amber with bold black folk motifs, a patterned hem and cuffs, and pearl-look buttons at the neckline. Sold unstitched; the photos show it sewn.', 'Shirt: digital printed textured lawn
Dupatta: digital printed textured lawn
Trouser: dyed cambric
Unstitched fabric: your tailor sews it to your size
Made by Zellbury, Essential Unstitched, design 0748
Soak the fabric in water before stitching. Do not bleach', 2999, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:48:18.898+00', '2026-12-23 06:59:18.828658+00'),
	(13, 'classic-panjabi', 'Classic Panjabi', 4, 'Panjabi', 'A plain, smooth panjabi with a band collar, button placket and a simple straight cut.', 'Chest and length in inches
M: 40 and 40
L: 42 and 42
XL: 44 and 44
XXL: 46 and 46', 1799, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:47:18.9+00', '2026-12-23 06:59:18.828658+00'),
	(14, 'horsebit-driver', 'Metal-Bar Driver', 5, 'Loafer', 'A smooth driving shoe with a metal bar across the vamp, a burgundy lining and moccasin stitching.', '', 1320, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:46:18.905+00', '2026-12-23 06:59:18.828658+00'),
	(15, 'everyday-laptop-backpack', 'Everyday Laptop Backpack', 6, 'Backpack', 'A slim, structured backpack with two zipped front pockets and side pockets, in a plain woven finish.', '', 999, NULL, '', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:45:18.909+00', '2026-12-23 06:59:18.828658+00'),
	(16, 'mask-mosallat-attar', 'Mask Mosallat Attar', 3, 'Attar', 'An attar in the Arabian style, for women and men, in a slim gold-capped bottle.', 'Alcohol-free attar oil
Available in 2, 3, 6 and 12 ml bottles', 350, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:44:18.912+00', '2026-12-23 06:59:18.828658+00'),
	(17, 'curved-shoulder-bag', 'Curved Shoulder Bag', 1, 'Shoulder bag', 'A softly curved shoulder bag with a zip top, a sturdy shoulder handle and a second, longer strap for wearing across the body.', '', 1999, NULL, '', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:43:18.914+00', '2026-12-23 06:59:18.828658+00'),
	(18, 'pistachio-two-piece', 'Pistachio Two Piece', 2, 'Two piece', 'A pistachio shirt fabric with plum printed panels and a matching printed dupatta. Sold unstitched; the photos show it sewn, with a trouser that is not included.', 'Shirt: printed lawn
Dupatta: printed lawn
No trouser fabric is included
Unstitched fabric: your tailor sews it to your size
Made by Zellbury, Essential Unstitched, design 5712
Soak the fabric in water before stitching. Do not bleach', 2199, NULL, '', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:42:18.919+00', '2026-12-23 06:59:18.828658+00'),
	(19, 'penny-slip-on', 'Penny Slip-On', 5, 'Loafer', 'A relaxed penny-strap slip-on with contrast stitching on a light, white sole.', '', 999, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:41:18.921+00', '2026-12-23 06:59:18.828658+00'),
	(20, 'mini-sling-backpack', 'Mini Sling Backpack', 6, 'Backpack', 'A compact sling with a zipped main pocket. Wear it on one shoulder or on both.', '', NULL, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:40:18.926+00', '2026-12-23 06:59:18.828658+00'),
	(21, 'relaxed-carry-satchel', 'Relaxed Carry Satchel', 1, 'Handbag', 'A slouchy satchel with studded handle tabs and gathered corners. It has a longer strap for hands-free days.', '', 1999, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:39:18.928+00', '2026-12-23 06:59:18.828658+00'),
	(22, 'vamper-blood-attar', 'Vamper Blood Attar', 3, 'Attar', 'A bold attar for daily wear and special occasions. The dark red bottle is closed with a gold crown.', 'Alcohol-free attar oil
Available in 2, 3, 6 and 12 ml bottles', 250, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:38:18.931+00', '2026-12-23 06:59:18.828658+00'),
	(23, 'indigo-paisley-three-piece', 'Indigo Paisley Three Piece', 2, 'Three piece', 'A fresh green and indigo paisley print with a trimmed neckline and a long, airy dupatta. Sold unstitched; the photos show it sewn.', 'Shirt: 2.5 metres of digital printed lawn
Dupatta: 2.5 metres of digital printed denting lawn
Trouser: 2.5 metres of dyed cambric
Unstitched fabric: your tailor sews it to your size
Made by Zellbury, Essential Unstitched, design 0949
Soak the fabric in water before stitching. Do not bleach', 3399, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:37:18.933+00', '2026-12-23 06:59:18.828658+00'),
	(24, 'zip-ankle-shoe', 'Zip Ankle Shoe', 5, 'Casual shoe', 'A soft-looking ankle shoe with a side zip and a rounded, easy profile.', '', 1320, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:36:18.935+00', '2026-12-23 06:59:18.828658+00'),
	(25, 'flat-oval-hair-clip', 'Flat Oval Hair Clip', 6, 'Hair accessory', 'A flat oval clip that lies close to the head, comfortable for sitting back or driving.', '', 130, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:35:18.943+00', '2026-12-23 06:59:18.828658+00'),
	(26, 'rose-charm-boston-bag', 'Rose Charm Boston Bag', 1, 'Handbag', 'A vintage-look Boston bag with zipped side pockets, contrast handles and a rose charm at the front.', '', 1699, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:34:18.946+00', '2026-12-23 06:59:18.828658+00'),
	(27, 'cream-lilac-three-piece', 'Cream & Lilac Three Piece', 2, 'Three piece', 'A cream three piece with a scalloped, embroidered neckline and a soft lilac printed dupatta. Sold unstitched; the photos show it sewn.', 'Shirt: dyed cotton with embroidery
Dupatta: digital printed zari chiffon
Trouser: dyed cotton
Unstitched fabric: your tailor sews it to your size
Made by Zellbury, Signature Unstitched, design 4038
Hand wash or dry clean', 4999, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:33:18.95+00', '2026-12-23 06:59:18.828658+00'),
	(28, 'panelled-street-sneaker', 'Panelled Street Sneaker', 5, 'Sneaker', 'A chunky, mid-cut sneaker with layered panels, pull tabs and a thick sole.', '', 1599, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:32:18.951+00', '2026-12-23 06:59:18.828658+00'),
	(29, 'amir-al-oud-attar', 'Amir Al Oud Attar', 3, 'Attar', 'A rich oud attar for women and men, in a faceted bottle with a pierced gold cap.', 'Alcohol-free attar oil
Available in 2, 3, 6 and 12 ml bottles', 250, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:31:18.956+00', '2026-12-23 06:59:18.828658+00'),
	(30, 'loop-hair-claw', 'Loop Hair Claw', 6, 'Hair accessory', 'A matte claw clip in a flowing loop shape.', '', 99, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:30:18.958+00', '2026-12-23 06:59:18.828658+00'),
	(31, 'toile-flap-satchel', 'Toile Flap Satchel', 1, 'Handbag', 'A top-handle satchel with a smooth flap over a toile-print body, finished with a gold-tone bird ornament at the closure.', '', 1599, NULL, '', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 06:29:18.961+00', '2026-12-23 06:59:18.828658+00'),
	(32, 'mint-garden-three-piece', 'Mint Garden Three Piece', 2, 'Three piece', 'A mint three piece with embroidered florals through the body, a finished hem and a coordinating dupatta. Sold unstitched; the photos show it sewn.', 'Shirt: digital printed lawn
Dupatta: digital printed and embroidered voile lawn
Trouser: dyed cotton
Embroidered neck piece and borders
Unstitched fabric: your tailor sews it to your size
Made by Adan’s Libas, Ziva Print, design 2216
Dry clean or gentle hand wash', 5299, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:28:18.964+00', '2026-12-23 06:59:18.828658+00'),
	(33, 'trail-shoe', 'Trail Shoe', 5, 'Outdoor shoe', 'A lace-up trail shoe with a protective toe, a deep-lugged sole and orange flashes at the midsole.', '', 5000, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:27:18.966+00', '2026-12-23 06:59:18.828658+00'),
	(34, 'sparkle-bow-hair-clip', 'Sparkle Bow Hair Clip', 6, 'Hair accessory', 'A long, curved clip edged with small stones and finished with a fabric bow.', '', 99, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:26:18.969+00', '2026-12-23 06:59:18.828658+00'),
	(35, 'wide-strap-crossbody', 'Wide-Strap Crossbody', 1, 'Crossbody', 'A soft, open-topped crossbody with a rounded base and a wide webbing strap that sits comfortably on the shoulder.', '', 1599, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:25:18.971+00', '2026-12-23 06:59:18.828658+00'),
	(36, 'teal-ruffle-three-piece', 'Teal Ruffle Three Piece', 2, 'Three piece', 'Deep teal with embroidered panels, ruffled cuffs and hem, and a printed dupatta. Made for occasions. Sold unstitched; the photos show it sewn.', 'Shirt: digital printed lawn
Dupatta: digital printed Bamber chiffon
Trouser: dyed cotton
Embroidered accessories for the neckline, sleeves or hem
Unstitched fabric: your tailor sews it to your size
Made by Adan’s Libas, Chantelle, design 1751', 7999, NULL, '', 'active', false, true, false, NULL, NULL, NULL, '2026-12-23 06:24:18.974+00', '2026-12-23 06:59:18.828658+00'),
	(37, 'mesh-trek-shoe', 'Mesh Trek Shoe', 5, 'Outdoor shoe', 'An open-mesh outdoor shoe with a toggle lace and a rugged sole.', '', 800, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:23:18.976+00', '2026-12-23 06:59:18.828658+00'),
	(38, 'organza-flower-hair-clip', 'Organza Flower Hair Clip', 6, 'Hair accessory', 'A sheer fabric flower with a crystal-look centre on a stone-edged clip.', '', 99, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:22:18.984+00', '2026-12-23 06:59:18.828658+00'),
	(39, 'scarf-handle-bucket-bag', 'Scarf-Handle Bucket Bag', 1, 'Bucket bag', 'A compact cylinder bag in a debossed pattern, with a scarf-wrapped handle, twin zip pulls and gold-tone padlock charms.', '', 1320, NULL, '', 'active', true, true, false, NULL, NULL, NULL, '2026-12-23 06:21:18.986+00', '2026-12-23 06:59:18.828658+00'),
	(40, 'ivory-rosewood-three-piece', 'Ivory Rosewood Three Piece', 2, 'Three piece', 'An ivory three piece with a rosewood patterned neckline, layered hem and a printed dupatta. Sold unstitched; the photos show it sewn.', 'Shirt: digital printed lawn
Dupatta: digital printed lawn
Trouser: dyed cotton
Unstitched fabric: your tailor sews it to your size
Made by Adan’s Libas, Flourish, design 4193
Dry clean or gentle hand wash. Do not bleach', 3999, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:20:18.991+00', '2026-12-23 06:59:18.828658+00'),
	(41, 'sculpted-runner', 'Sculpted Runner', 5, 'Sneaker', 'A knit-look running shoe with a sculpted sole and a corded heel tab.', '', 1450, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:19:18.992+00', '2026-12-23 06:59:18.828658+00'),
	(42, 'crystal-dot-hair-claw', 'Crystal-Dot Hair Claw', 6, 'Hair accessory', 'A glossy claw clip dotted with small crystal-look clusters.', '', 79, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:18:18.998+00', '2026-12-23 06:59:18.828658+00'),
	(43, 'patent-baguette-bag', 'Patent Baguette Bag', 1, 'Shoulder bag', 'A slim, high-shine shoulder bag with a flared base and a neat gold-tone clasp.', '', 899, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:17:19.005+00', '2026-12-23 06:59:18.828658+00'),
	(44, 'wave-sole-runner', 'Wave-Sole Runner', 5, 'Sneaker', 'A light, low-profile runner with a smooth curved sole.', '', 949, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:16:19.008+00', '2026-12-23 06:59:18.828658+00'),
	(45, 'round-twist-hair-claw', 'Round Twist Hair Claw', 6, 'Hair accessory', 'A small rounded claw with an open twist design for half-up styles.', '', 79, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:15:19.01+00', '2026-12-23 06:59:18.828658+00'),
	(46, 'round-crossbody-bag', 'Round Crossbody Bag', 1, 'Crossbody', 'A sculpted circular crossbody with raised seam detailing and a slim, shoulder strap.', '', 899, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:14:19.013+00', '2026-12-23 06:59:18.828658+00'),
	(47, 'gradient-trainer', 'Gradient Trainer', 5, 'Sneaker', 'A chunky trainer that fades from deep blue to cream, on a layered sole.', '', 1799, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:13:19.016+00', '2026-12-23 06:59:18.828658+00'),
	(48, 'long-curve-hair-claw', 'Long Curve Hair Claw', 6, 'Hair accessory', 'A long, curved claw with a matte loop, sized for thicker hair.', '', 99, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:12:19.019+00', '2026-12-23 06:59:18.828658+00'),
	(49, 'quilted-scarf-tote', 'Quilted Scarf Tote', 1, 'Handbag', 'A structured red tote with a tonal quilted texture, tied with a printed silk-look scarf. Carry it by hand or on the shoulder strap.', '', 2499, NULL, '', 'active', false, true, false, NULL, NULL, NULL, '2026-12-23 06:11:19.021+00', '2026-12-23 06:59:18.828658+00'),
	(50, 'retro-panel-trainer', 'Retro Panel Trainer', 5, 'Sneaker', 'A retro trainer in sand, cream and olive panels on a thick, two-tone sole.', '', 1649, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:10:19.022+00', '2026-12-23 06:59:18.828658+00');
INSERT INTO public.products VALUES
	(51, 'football-shirt-keyring', 'Football Shirt Keyring', 6, 'Keyring', 'A small moulded keyring in the shape of a number 10 football shirt.', '', NULL, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:09:19.025+00', '2026-12-23 06:59:18.828658+00'),
	(52, 'heritage-panel-tote', 'Heritage Panel Tote', 1, 'Handbag', 'A structured red tote covered in nine gold-toned illustrated panels and finished with a satin-look bow.', '', 2499, NULL, '', 'active', false, true, false, NULL, NULL, NULL, '2026-12-23 06:08:19.027+00', '2026-12-23 06:59:18.828658+00'),
	(53, 'flame-line-trainer', 'Flame-Line Trainer', 5, 'Sneaker', 'A white trainer with flowing line graphics and a cut-out sole.', '', 1199, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:07:19.028+00', '2026-12-23 06:59:18.828658+00'),
	(54, 'brocade-kiss-lock-bag', 'Brocade Kiss-Lock Bag', 1, 'Evening bag', 'An evening bag in floral brocade with a kiss-lock frame, a metal top handle, a chain strap and a tassel.', '', 1499, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:06:19.032+00', '2026-12-23 06:59:18.828658+00'),
	(55, 'sock-knit-sneaker', 'Sock-Knit Sneaker', 5, 'Sneaker', 'A knit sneaker with a high tongue and a split sole.', '', 999, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:05:19.034+00', '2026-12-23 06:59:18.828658+00'),
	(56, 'structured-croc-top-handle', 'Structured Croc Top-Handle Bag', 1, 'Handbag', 'A long, structured top-handle bag with a deep croc-embossed finish and a round charm. Opens wide with a zip top.', '', 4500, NULL, '', 'active', true, true, false, NULL, NULL, NULL, '2026-12-23 06:04:19.037+00', '2026-12-23 06:59:18.828658+00'),
	(57, 'mesh-flow-runner', 'Mesh Flow Runner', 5, 'Sneaker', 'A smooth mesh runner in pale stone and blue with a curved sole.', '', 1799, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:03:19.04+00', '2026-12-23 06:59:18.828658+00'),
	(58, 'knot-phone-pouch', 'Knot Phone Pouch', 1, 'Crossbody', 'A slim crossbody pouch for phone, cards and keys, finished with a cord knot.', '', 399, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:02:19.042+00', '2026-12-23 06:59:18.828658+00'),
	(59, 'lace-runner-red', 'Lace Runner, Black & Red', 5, 'Sneaker', 'A black lace-up runner with a red lining and red flashes on the sole.', '', 1799, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:01:19.045+00', '2026-12-23 06:59:18.828658+00'),
	(60, 'scarf-lock-bucket-set', 'Scarf & Lock Bucket Set', 1, 'Handbag set', 'An open-topped bucket bag with a padlock closure and a scarf-wrapped handle, supplied with a matching zipped pouch.', '', NULL, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 06:00:19.047+00', '2026-12-23 06:59:18.828658+00'),
	(61, 'lace-runner-white', 'Lace Runner, Black & White', 5, 'Sneaker', 'A black lace-up runner with white side detailing and a white sole.', '', 1299, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:59:19.051+00', '2026-12-23 06:59:18.828658+00'),
	(62, 'quilted-vanity-bag', 'Quilted Vanity Bag', 1, 'Mini bag', 'A quilted mini vanity case with a gold-tone top handle, a flower emblem and a chain strap.', '', 1899, NULL, '', 'active', true, false, false, NULL, NULL, NULL, '2026-12-23 05:58:19.053+00', '2026-12-23 06:59:18.828658+00'),
	(63, 'retro-suede-look-sneaker', 'Low Retro Sneaker', 5, 'Sneaker', 'A low black sneaker with tonal panels on a cream wedge sole.', '', 1299, NULL, 'Choose the size you want. We confirm it is available by phone before dispatch.', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:57:19.058+00', '2026-12-23 06:59:18.828658+00'),
	(64, 'pebbled-dome-bag', 'Pebbled Dome Bag', 1, 'Handbag', 'A rounded dome bag in a pebbled texture with smooth contrast trim, a push-lock tab and a shoulder strap.', '', NULL, NULL, '', 'active', false, true, false, NULL, NULL, NULL, '2026-12-23 05:56:19.06+00', '2026-12-23 06:59:18.828658+00'),
	(65, 'half-moon-ring-bag', 'Half-Moon Ring Bag', 1, 'Mini bag', 'A half-moon flap bag with a curved top handle that finishes in an oversized gold-tone ring.', '', 1699, NULL, '', 'active', false, true, false, NULL, NULL, NULL, '2026-12-23 05:55:19.062+00', '2026-12-23 06:59:18.828658+00'),
	(66, 'silk-print-hobo', 'Silk-Print Hobo', 1, 'Shoulder bag', 'A soft hobo with knotted handles in painterly floral prints. Each print is its own character.', '', NULL, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:54:19.068+00', '2026-12-23 06:59:18.828658+00'),
	(67, 'buckled-carryall', 'Buckled Carryall', 1, 'Handbag', 'An everyday carryall with a soft, dipped top, buckled side straps and two zipped front pockets. Includes a longer shoulder strap.', '', NULL, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:53:19.078+00', '2026-12-23 06:59:18.828658+00'),
	(68, 'doodle-print-tote', 'Doodle-Print Tote', 1, 'Tote', 'A light everyday tote with a hand-drawn style print and slim contrast handles.', '', 699, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:52:19.081+00', '2026-12-23 06:59:18.828658+00'),
	(69, 'stitched-lines-tote', 'Stitched Lines Tote', 1, 'Tote', 'A wide, open tote with raised multicolour stitching over a quilted ground.', '', NULL, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:51:19.085+00', '2026-12-23 06:59:18.828658+00'),
	(70, 'barrel-sport-bag', 'Barrel Sport Bag', 1, 'Crossbody', 'A bright little barrel bag with webbing handles, a zipped front pocket and a wide crossbody strap.', '', NULL, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:50:19.087+00', '2026-12-23 06:59:18.828658+00'),
	(71, 'canvas-sling-hobo', 'Canvas Sling Hobo', 1, 'Crossbody', 'A soft crescent sling for days on the move, with a wide strap and a relaxed shape.', '', 699, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:49:19.092+00', '2026-12-23 06:59:18.828658+00'),
	(72, 'campus-print-backpack', 'Campus Print Backpack', 1, 'Backpack', 'A lightweight everyday backpack with side pockets and a zipped front, in small-scale prints.', '', 1399, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:48:19.094+00', '2026-12-23 06:59:18.828658+00'),
	(73, 'ink-cloud-backpack', 'Ink Cloud Backpack', 1, 'Backpack', 'A roomy backpack washed in watercolour ink tones with a script print, zipped front pocket and side pockets.', '', NULL, NULL, '', 'active', false, false, false, NULL, NULL, NULL, '2026-12-23 05:47:19.103+00', '2026-12-23 06:59:18.828658+00');
INSERT INTO public.variants VALUES
	(1, 1, 'Black', '#1b1a1a', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(2, 1, 'Burgundy', '#5e1626', 'Red', NULL, NULL, NULL, true, 1, NULL),
	(3, 1, 'Coffee', '#33211f', 'Brown', NULL, NULL, NULL, true, 2, NULL),
	(4, 1, 'Forest', '#17412f', 'Green', NULL, NULL, NULL, true, 3, NULL),
	(5, 1, 'Tan', '#9a4b20', 'Brown', NULL, NULL, NULL, true, 4, NULL),
	(6, 1, 'Sky blue', '#7f97a3', 'Blue', NULL, NULL, NULL, true, 5, NULL),
	(7, 1, 'Grey', '#6f6e72', 'Grey', NULL, NULL, NULL, true, 6, NULL),
	(8, 1, 'Silver', '#c9c9c6', 'Grey', NULL, NULL, NULL, true, 7, NULL),
	(9, 1, 'Gold', '#cfa03c', 'Yellow', NULL, NULL, NULL, true, 8, NULL),
	(10, 2, 'Emerald', '#2f6f60', 'Green', NULL, NULL, NULL, true, 0, NULL),
	(11, 3, NULL, NULL, NULL, '2 ml', NULL, NULL, true, 0, NULL),
	(12, 3, NULL, NULL, NULL, '3 ml', NULL, NULL, true, 1, 450),
	(13, 3, NULL, NULL, NULL, '6 ml', NULL, NULL, true, 2, 899),
	(14, 3, NULL, NULL, NULL, '12 ml', NULL, NULL, true, 3, 1499),
	(15, 4, 'Rosewood', '#7a4a48', 'Pink', 'M', NULL, NULL, true, 0, NULL),
	(16, 4, 'Rosewood', '#7a4a48', 'Pink', 'L', NULL, NULL, true, 1, NULL),
	(17, 4, 'Rosewood', '#7a4a48', 'Pink', 'XL', NULL, NULL, true, 2, NULL),
	(18, 4, 'Rosewood', '#7a4a48', 'Pink', 'XXL', NULL, NULL, true, 3, NULL),
	(19, 4, 'Charcoal', '#2c2a2a', 'Black', 'M', NULL, NULL, true, 4, NULL),
	(20, 4, 'Charcoal', '#2c2a2a', 'Black', 'L', NULL, NULL, true, 5, NULL),
	(21, 4, 'Charcoal', '#2c2a2a', 'Black', 'XL', NULL, NULL, true, 6, NULL),
	(22, 4, 'Charcoal', '#2c2a2a', 'Black', 'XXL', NULL, NULL, true, 7, NULL),
	(23, 4, 'Plum', '#4a2745', 'Purple', 'M', NULL, NULL, true, 8, NULL),
	(24, 4, 'Plum', '#4a2745', 'Purple', 'L', NULL, NULL, true, 9, NULL),
	(25, 4, 'Plum', '#4a2745', 'Purple', 'XL', NULL, NULL, true, 10, NULL),
	(26, 4, 'Plum', '#4a2745', 'Purple', 'XXL', NULL, NULL, true, 11, NULL),
	(27, 4, 'Silver grey', '#a5a5aa', 'Grey', 'M', NULL, NULL, true, 12, NULL),
	(28, 4, 'Silver grey', '#a5a5aa', 'Grey', 'L', NULL, NULL, true, 13, NULL),
	(29, 4, 'Silver grey', '#a5a5aa', 'Grey', 'XL', NULL, NULL, true, 14, NULL),
	(30, 4, 'Silver grey', '#a5a5aa', 'Grey', 'XXL', NULL, NULL, true, 15, NULL),
	(31, 4, 'White', '#e5e2f0', 'White', 'M', NULL, NULL, true, 16, NULL),
	(32, 4, 'White', '#e5e2f0', 'White', 'L', NULL, NULL, true, 17, NULL),
	(33, 4, 'White', '#e5e2f0', 'White', 'XL', NULL, NULL, true, 18, NULL),
	(34, 4, 'White', '#e5e2f0', 'White', 'XXL', NULL, NULL, true, 19, NULL),
	(35, 5, 'Brown', '#4c382b', 'Brown', '40', NULL, NULL, true, 0, NULL),
	(36, 5, 'Brown', '#4c382b', 'Brown', '41', NULL, NULL, true, 1, NULL),
	(37, 5, 'Brown', '#4c382b', 'Brown', '42', NULL, NULL, true, 2, NULL),
	(38, 5, 'Brown', '#4c382b', 'Brown', '43', NULL, NULL, true, 3, NULL),
	(39, 5, 'Brown', '#4c382b', 'Brown', '44', NULL, NULL, true, 4, NULL),
	(40, 5, 'Black', '#26282b', 'Black', '40', NULL, NULL, true, 5, NULL),
	(41, 5, 'Black', '#26282b', 'Black', '41', NULL, NULL, true, 6, NULL),
	(42, 5, 'Black', '#26282b', 'Black', '42', NULL, NULL, true, 7, NULL),
	(43, 5, 'Black', '#26282b', 'Black', '43', NULL, NULL, true, 8, NULL),
	(44, 5, 'Black', '#26282b', 'Black', '44', NULL, NULL, true, 9, NULL),
	(45, 5, 'Grey', '#4f4f55', 'Grey', '40', NULL, NULL, true, 10, NULL),
	(46, 5, 'Grey', '#4f4f55', 'Grey', '41', NULL, NULL, true, 11, NULL),
	(47, 5, 'Grey', '#4f4f55', 'Grey', '42', NULL, NULL, true, 12, NULL),
	(48, 5, 'Grey', '#4f4f55', 'Grey', '43', NULL, NULL, true, 13, NULL),
	(49, 5, 'Grey', '#4f4f55', 'Grey', '44', NULL, NULL, true, 14, NULL),
	(50, 6, 'Navy', '#12224a', 'Blue', NULL, NULL, NULL, true, 0, NULL);
INSERT INTO public.variants VALUES
	(51, 6, 'Black', '#141414', 'Black', NULL, NULL, NULL, true, 1, NULL),
	(52, 6, 'Red', '#a80f1d', 'Red', NULL, NULL, NULL, true, 2, NULL),
	(53, 6, 'Brown', '#6d2f16', 'Brown', NULL, NULL, NULL, true, 3, NULL),
	(54, 6, 'Taupe', '#a08b7f', 'Brown', NULL, NULL, NULL, true, 4, NULL),
	(55, 6, 'White', '#e9e8e6', 'White', NULL, NULL, NULL, true, 5, NULL),
	(56, 6, 'Pink', '#eda3b4', 'Pink', NULL, NULL, NULL, true, 6, NULL),
	(57, 7, 'Coral', '#e8785a', 'Pink', NULL, NULL, NULL, true, 0, NULL),
	(58, 8, NULL, NULL, NULL, '2 ml', NULL, NULL, true, 0, NULL),
	(59, 8, NULL, NULL, NULL, '3 ml', NULL, NULL, true, 1, 350),
	(60, 8, NULL, NULL, NULL, '6 ml', NULL, NULL, true, 2, 499),
	(61, 8, NULL, NULL, NULL, '12 ml', NULL, NULL, true, 3, 799),
	(62, 9, 'Brown', '#7a5634', 'Brown', '40', NULL, NULL, true, 0, NULL),
	(63, 9, 'Brown', '#7a5634', 'Brown', '41', NULL, NULL, true, 1, NULL),
	(64, 9, 'Brown', '#7a5634', 'Brown', '42', NULL, NULL, true, 2, NULL),
	(65, 9, 'Brown', '#7a5634', 'Brown', '43', NULL, NULL, true, 3, NULL),
	(66, 9, 'Brown', '#7a5634', 'Brown', '44', NULL, NULL, true, 4, NULL),
	(67, 9, 'Black', '#232323', 'Black', '40', NULL, NULL, true, 5, NULL),
	(68, 9, 'Black', '#232323', 'Black', '41', NULL, NULL, true, 6, NULL),
	(69, 9, 'Black', '#232323', 'Black', '42', NULL, NULL, true, 7, NULL),
	(70, 9, 'Black', '#232323', 'Black', '43', NULL, NULL, true, 8, NULL),
	(71, 9, 'Black', '#232323', 'Black', '44', NULL, NULL, true, 9, NULL),
	(72, 10, 'Ivory & black', '#e6e0d4', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(73, 11, 'Green', '#8fae9b', 'Green', NULL, NULL, NULL, true, 0, NULL),
	(74, 11, 'Black', '#2b2b2b', 'Black', NULL, NULL, NULL, true, 1, NULL),
	(75, 11, 'Blue', '#93b3c4', 'Blue', NULL, NULL, NULL, true, 2, NULL),
	(76, 11, 'Beige', '#d6c2ad', 'Beige', NULL, NULL, NULL, true, 3, NULL),
	(77, 11, 'Pink', '#e8bcc0', 'Pink', NULL, NULL, NULL, true, 4, NULL),
	(78, 12, 'Amber', '#d98a1e', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(79, 13, 'White', '#efefef', 'White', 'M', NULL, NULL, true, 0, NULL),
	(80, 13, 'White', '#efefef', 'White', 'L', NULL, NULL, true, 1, NULL),
	(81, 13, 'White', '#efefef', 'White', 'XL', NULL, NULL, true, 2, NULL),
	(82, 13, 'White', '#efefef', 'White', 'XXL', NULL, NULL, true, 3, NULL),
	(83, 13, 'Aubergine', '#4a1f45', 'Purple', 'M', NULL, NULL, true, 4, NULL),
	(84, 13, 'Aubergine', '#4a1f45', 'Purple', 'L', NULL, NULL, true, 5, NULL),
	(85, 13, 'Aubergine', '#4a1f45', 'Purple', 'XL', NULL, NULL, true, 6, NULL),
	(86, 13, 'Aubergine', '#4a1f45', 'Purple', 'XXL', NULL, NULL, true, 7, NULL),
	(87, 14, 'Black', '#2a2428', 'Black', '40', NULL, NULL, true, 0, NULL),
	(88, 14, 'Black', '#2a2428', 'Black', '41', NULL, NULL, true, 1, NULL),
	(89, 14, 'Black', '#2a2428', 'Black', '42', NULL, NULL, true, 2, NULL),
	(90, 14, 'Black', '#2a2428', 'Black', '43', NULL, NULL, true, 3, NULL),
	(91, 14, 'Black', '#2a2428', 'Black', '44', NULL, NULL, true, 4, NULL),
	(92, 15, 'Grey', '#8d8f94', 'Grey', NULL, NULL, NULL, true, 0, NULL),
	(93, 15, 'Navy', '#2b3a5e', 'Blue', NULL, NULL, NULL, true, 1, NULL),
	(94, 15, 'Black', '#1d1d1f', 'Black', NULL, NULL, NULL, true, 2, NULL),
	(95, 16, NULL, NULL, NULL, '2 ml', NULL, NULL, true, 0, NULL),
	(96, 16, NULL, NULL, NULL, '3 ml', NULL, NULL, true, 1, 450),
	(97, 16, NULL, NULL, NULL, '6 ml', NULL, NULL, true, 2, 899),
	(98, 16, NULL, NULL, NULL, '12 ml', NULL, NULL, true, 3, 1499),
	(99, 17, 'Camel', '#b98f6b', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(100, 17, 'Black', '#191817', 'Black', NULL, NULL, NULL, true, 1, NULL);
INSERT INTO public.variants VALUES
	(101, 17, 'Chestnut', '#6b3b1f', 'Brown', NULL, NULL, NULL, true, 2, NULL),
	(102, 17, 'Espresso', '#38241d', 'Brown', NULL, NULL, NULL, true, 3, NULL),
	(103, 17, 'Grey', '#7a7069', 'Grey', NULL, NULL, NULL, true, 4, NULL),
	(104, 17, 'Tan', '#9c5a2f', 'Brown', NULL, NULL, NULL, true, 5, NULL),
	(105, 18, 'Pistachio', '#a5b874', 'Green', NULL, NULL, NULL, true, 0, NULL),
	(106, 19, 'Tan', '#9a5722', 'Brown', '40', NULL, NULL, true, 0, NULL),
	(107, 19, 'Tan', '#9a5722', 'Brown', '41', NULL, NULL, true, 1, NULL),
	(108, 19, 'Tan', '#9a5722', 'Brown', '42', NULL, NULL, true, 2, NULL),
	(109, 19, 'Tan', '#9a5722', 'Brown', '43', NULL, NULL, true, 3, NULL),
	(110, 19, 'Tan', '#9a5722', 'Brown', '44', NULL, NULL, true, 4, NULL),
	(111, 19, 'Black', '#2b2420', 'Black', '40', NULL, NULL, true, 5, NULL),
	(112, 19, 'Black', '#2b2420', 'Black', '41', NULL, NULL, true, 6, NULL),
	(113, 19, 'Black', '#2b2420', 'Black', '42', NULL, NULL, true, 7, NULL),
	(114, 19, 'Black', '#2b2420', 'Black', '43', NULL, NULL, true, 8, NULL),
	(115, 19, 'Black', '#2b2420', 'Black', '44', NULL, NULL, true, 9, NULL),
	(116, 20, 'Black', '#1c1c1c', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(117, 20, 'Cream', '#e0d2bc', 'Beige', NULL, NULL, NULL, true, 1, NULL),
	(118, 21, 'Black', '#23211f', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(119, 21, 'Burgundy', '#5a1a20', 'Red', NULL, NULL, NULL, true, 1, NULL),
	(120, 21, 'Coffee', '#4a3024', 'Brown', NULL, NULL, NULL, true, 2, NULL),
	(121, 21, 'Tan', '#8a4b1f', 'Brown', NULL, NULL, NULL, true, 3, NULL),
	(122, 22, NULL, NULL, NULL, '2 ml', NULL, NULL, true, 0, NULL),
	(123, 22, NULL, NULL, NULL, '3 ml', NULL, NULL, true, 1, 350),
	(124, 22, NULL, NULL, NULL, '6 ml', NULL, NULL, true, 2, 599),
	(125, 22, NULL, NULL, NULL, '12 ml', NULL, NULL, true, 3, 899),
	(126, 23, 'Indigo', '#46628f', 'Blue', NULL, NULL, NULL, true, 0, NULL),
	(127, 24, 'Sand', '#b59b78', 'Beige', '40', NULL, NULL, true, 0, NULL),
	(128, 24, 'Sand', '#b59b78', 'Beige', '41', NULL, NULL, true, 1, NULL),
	(129, 24, 'Sand', '#b59b78', 'Beige', '42', NULL, NULL, true, 2, NULL),
	(130, 24, 'Sand', '#b59b78', 'Beige', '43', NULL, NULL, true, 3, NULL),
	(131, 24, 'Sand', '#b59b78', 'Beige', '44', NULL, NULL, true, 4, NULL),
	(132, 24, 'Black', '#1f1e1e', 'Black', '40', NULL, NULL, true, 5, NULL),
	(133, 24, 'Black', '#1f1e1e', 'Black', '41', NULL, NULL, true, 6, NULL),
	(134, 24, 'Black', '#1f1e1e', 'Black', '42', NULL, NULL, true, 7, NULL),
	(135, 24, 'Black', '#1f1e1e', 'Black', '43', NULL, NULL, true, 8, NULL),
	(136, 24, 'Black', '#1f1e1e', 'Black', '44', NULL, NULL, true, 9, NULL),
	(137, 24, 'Grey', '#7c7b7a', 'Grey', '40', NULL, NULL, true, 10, NULL),
	(138, 24, 'Grey', '#7c7b7a', 'Grey', '41', NULL, NULL, true, 11, NULL),
	(139, 24, 'Grey', '#7c7b7a', 'Grey', '42', NULL, NULL, true, 12, NULL),
	(140, 24, 'Grey', '#7c7b7a', 'Grey', '43', NULL, NULL, true, 13, NULL),
	(141, 24, 'Grey', '#7c7b7a', 'Grey', '44', NULL, NULL, true, 14, NULL),
	(142, 25, 'Coffee', '#5a4541', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(143, 25, 'Black', '#1b1d1c', 'Black', NULL, NULL, NULL, true, 1, NULL),
	(144, 25, 'Champagne', '#d6c99a', 'Beige', NULL, NULL, NULL, true, 2, NULL),
	(145, 25, 'Ivory', '#e8e3ca', 'White', NULL, NULL, NULL, true, 3, NULL),
	(146, 25, 'Apricot', '#cba180', 'Brown', NULL, NULL, NULL, true, 4, NULL),
	(147, 26, 'Tan', '#b5662f', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(148, 26, 'Olive', '#4b5138', 'Green', NULL, NULL, NULL, true, 1, NULL),
	(149, 26, 'Black', '#262524', 'Black', NULL, NULL, NULL, true, 2, NULL),
	(150, 26, 'Red', '#b7202b', 'Red', NULL, NULL, NULL, true, 3, NULL);
INSERT INTO public.variants VALUES
	(151, 26, 'Rose', '#c08a78', 'Pink', NULL, NULL, NULL, true, 4, NULL),
	(152, 27, 'Cream', '#e5d9bd', 'Beige', NULL, NULL, NULL, true, 0, NULL),
	(153, 28, 'Off-white', '#ddd8cc', 'White', '40', NULL, NULL, true, 0, NULL),
	(154, 28, 'Off-white', '#ddd8cc', 'White', '41', NULL, NULL, true, 1, NULL),
	(155, 28, 'Off-white', '#ddd8cc', 'White', '42', NULL, NULL, true, 2, NULL),
	(156, 28, 'Off-white', '#ddd8cc', 'White', '43', NULL, NULL, true, 3, NULL),
	(157, 28, 'Off-white', '#ddd8cc', 'White', '44', NULL, NULL, true, 4, NULL),
	(158, 28, 'Black', '#25262a', 'Black', '40', NULL, NULL, true, 5, NULL),
	(159, 28, 'Black', '#25262a', 'Black', '41', NULL, NULL, true, 6, NULL),
	(160, 28, 'Black', '#25262a', 'Black', '42', NULL, NULL, true, 7, NULL),
	(161, 28, 'Black', '#25262a', 'Black', '43', NULL, NULL, true, 8, NULL),
	(162, 28, 'Black', '#25262a', 'Black', '44', NULL, NULL, true, 9, NULL),
	(163, 29, NULL, NULL, NULL, '2 ml', NULL, NULL, true, 0, NULL),
	(164, 29, NULL, NULL, NULL, '3 ml', NULL, NULL, true, 1, 350),
	(165, 29, NULL, NULL, NULL, '6 ml', NULL, NULL, true, 2, 499),
	(166, 29, NULL, NULL, NULL, '12 ml', NULL, NULL, true, 3, 799),
	(167, 30, 'Black', '#1c1f24', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(168, 30, 'Coffee', '#4a413e', 'Brown', NULL, NULL, NULL, true, 1, NULL),
	(169, 30, 'White', '#e9e9e3', 'White', NULL, NULL, NULL, true, 2, NULL),
	(170, 30, 'Taupe', '#8a7a66', 'Brown', NULL, NULL, NULL, true, 3, NULL),
	(171, 31, 'Ivory', '#ece7e2', 'White', NULL, NULL, NULL, true, 0, NULL),
	(172, 31, 'Blue', '#48617f', 'Blue', NULL, NULL, NULL, true, 1, NULL),
	(173, 31, 'Black', '#2a2c30', 'Black', NULL, NULL, NULL, true, 2, NULL),
	(174, 31, 'Pink', '#efb9b8', 'Pink', NULL, NULL, NULL, true, 3, NULL),
	(175, 32, 'Mint', '#9fc0a8', 'Green', NULL, NULL, NULL, true, 0, NULL),
	(176, 33, 'Olive', '#5b5140', 'Green', '40', NULL, NULL, true, 0, NULL),
	(177, 33, 'Olive', '#5b5140', 'Green', '41', NULL, NULL, true, 1, NULL),
	(178, 33, 'Olive', '#5b5140', 'Green', '42', NULL, NULL, true, 2, NULL),
	(179, 33, 'Olive', '#5b5140', 'Green', '43', NULL, NULL, true, 3, NULL),
	(180, 33, 'Olive', '#5b5140', 'Green', '44', NULL, NULL, true, 4, NULL),
	(181, 34, 'Black', '#29272a', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(182, 35, 'Beige', '#c39c80', 'Beige', NULL, NULL, NULL, true, 0, NULL),
	(183, 35, 'Teal', '#28434f', 'Green', NULL, NULL, NULL, true, 1, NULL),
	(184, 35, 'Black', '#1c1b1b', 'Black', NULL, NULL, NULL, true, 2, NULL),
	(185, 35, 'Brown', '#4b2c20', 'Brown', NULL, NULL, NULL, true, 3, NULL),
	(186, 36, 'Teal', '#12788a', 'Green', NULL, NULL, NULL, true, 0, NULL),
	(187, 37, 'Black', '#1f1d1b', 'Black', '40', NULL, NULL, true, 0, NULL),
	(188, 37, 'Black', '#1f1d1b', 'Black', '41', NULL, NULL, true, 1, NULL),
	(189, 37, 'Black', '#1f1d1b', 'Black', '42', NULL, NULL, true, 2, NULL),
	(190, 37, 'Black', '#1f1d1b', 'Black', '43', NULL, NULL, true, 3, NULL),
	(191, 37, 'Black', '#1f1d1b', 'Black', '44', NULL, NULL, true, 4, NULL),
	(192, 37, 'Khaki', '#867549', 'Brown', '40', NULL, NULL, true, 5, NULL),
	(193, 37, 'Khaki', '#867549', 'Brown', '41', NULL, NULL, true, 6, NULL),
	(194, 37, 'Khaki', '#867549', 'Brown', '42', NULL, NULL, true, 7, NULL),
	(195, 37, 'Khaki', '#867549', 'Brown', '43', NULL, NULL, true, 8, NULL),
	(196, 37, 'Khaki', '#867549', 'Brown', '44', NULL, NULL, true, 9, NULL),
	(197, 37, 'Grey', '#69737d', 'Grey', '40', NULL, NULL, true, 10, NULL),
	(198, 37, 'Grey', '#69737d', 'Grey', '41', NULL, NULL, true, 11, NULL),
	(199, 37, 'Grey', '#69737d', 'Grey', '42', NULL, NULL, true, 12, NULL),
	(200, 37, 'Grey', '#69737d', 'Grey', '43', NULL, NULL, true, 13, NULL);
INSERT INTO public.variants VALUES
	(201, 37, 'Grey', '#69737d', 'Grey', '44', NULL, NULL, true, 14, NULL),
	(202, 38, 'Black', '#1f1f23', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(203, 39, 'Green', '#1e4a34', 'Green', NULL, NULL, NULL, true, 0, NULL),
	(204, 39, 'Cognac', '#8c4a24', 'Red', NULL, NULL, NULL, true, 1, NULL),
	(205, 39, 'Camel', '#b98a5c', 'Brown', NULL, NULL, NULL, true, 2, NULL),
	(206, 39, 'Black', '#1a1919', 'Black', NULL, NULL, NULL, true, 3, NULL),
	(207, 40, 'Ivory', '#e6dfd2', 'White', NULL, NULL, NULL, true, 0, NULL),
	(208, 41, 'Black', '#1f1e22', 'Black', '40', NULL, NULL, true, 0, NULL),
	(209, 41, 'Black', '#1f1e22', 'Black', '41', NULL, NULL, true, 1, NULL),
	(210, 41, 'Black', '#1f1e22', 'Black', '42', NULL, NULL, true, 2, NULL),
	(211, 41, 'Black', '#1f1e22', 'Black', '43', NULL, NULL, true, 3, NULL),
	(212, 41, 'Black', '#1f1e22', 'Black', '44', NULL, NULL, true, 4, NULL),
	(213, 41, 'Grey', '#4e4d55', 'Grey', '40', NULL, NULL, true, 5, NULL),
	(214, 41, 'Grey', '#4e4d55', 'Grey', '41', NULL, NULL, true, 6, NULL),
	(215, 41, 'Grey', '#4e4d55', 'Grey', '42', NULL, NULL, true, 7, NULL),
	(216, 41, 'Grey', '#4e4d55', 'Grey', '43', NULL, NULL, true, 8, NULL),
	(217, 41, 'Grey', '#4e4d55', 'Grey', '44', NULL, NULL, true, 9, NULL),
	(218, 42, 'Burgundy', '#4c1024', 'Red', NULL, NULL, NULL, true, 0, NULL),
	(219, 42, 'Tortoise', '#6d4b36', 'Brown', NULL, NULL, NULL, true, 1, NULL),
	(220, 42, 'Pearl', '#e9e4da', 'White', NULL, NULL, NULL, true, 2, NULL),
	(221, 42, 'Pink', '#e9a498', 'Pink', NULL, NULL, NULL, true, 3, NULL),
	(222, 42, 'Cream', '#e6dcb4', 'Beige', NULL, NULL, NULL, true, 4, NULL),
	(223, 42, 'Blue', '#a5c1e6', 'Blue', NULL, NULL, NULL, true, 5, NULL),
	(224, 43, 'Red', '#8f1424', 'Red', NULL, NULL, NULL, true, 0, NULL),
	(225, 43, 'Beige', '#cfa27c', 'Beige', NULL, NULL, NULL, true, 1, NULL),
	(226, 43, 'Brown', '#4d2a20', 'Brown', NULL, NULL, NULL, true, 2, NULL),
	(227, 43, 'Black', '#151515', 'Black', NULL, NULL, NULL, true, 3, NULL),
	(228, 43, 'Green', '#1f8a45', 'Green', NULL, NULL, NULL, true, 4, NULL),
	(229, 44, 'Black', '#333336', 'Black', '40', NULL, NULL, true, 0, NULL),
	(230, 44, 'Black', '#333336', 'Black', '41', NULL, NULL, true, 1, NULL),
	(231, 44, 'Black', '#333336', 'Black', '42', NULL, NULL, true, 2, NULL),
	(232, 44, 'Black', '#333336', 'Black', '43', NULL, NULL, true, 3, NULL),
	(233, 44, 'Black', '#333336', 'Black', '44', NULL, NULL, true, 4, NULL),
	(234, 45, 'Black', '#1b191a', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(235, 45, 'Olive', '#84783a', 'Green', NULL, NULL, NULL, true, 1, NULL),
	(236, 45, 'Amber', '#8c5a24', 'Brown', NULL, NULL, NULL, true, 2, NULL),
	(237, 45, 'Smoke', '#7e7683', 'Grey', NULL, NULL, NULL, true, 3, NULL),
	(238, 46, 'Black', '#1d1c1c', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(239, 46, 'Camel', '#c08a45', 'Brown', NULL, NULL, NULL, true, 1, NULL),
	(240, 46, 'Blue', '#2d8fc4', 'Blue', NULL, NULL, NULL, true, 2, NULL),
	(241, 46, 'Ivory', '#ebe6dc', 'White', NULL, NULL, NULL, true, 3, NULL),
	(242, 46, 'Orange', '#e2622a', 'Orange', NULL, NULL, NULL, true, 4, NULL),
	(243, 47, 'Blue', '#4e86bd', 'Blue', '40', NULL, NULL, true, 0, NULL),
	(244, 47, 'Blue', '#4e86bd', 'Blue', '41', NULL, NULL, true, 1, NULL),
	(245, 47, 'Blue', '#4e86bd', 'Blue', '42', NULL, NULL, true, 2, NULL),
	(246, 47, 'Blue', '#4e86bd', 'Blue', '43', NULL, NULL, true, 3, NULL),
	(247, 47, 'Blue', '#4e86bd', 'Blue', '44', NULL, NULL, true, 4, NULL),
	(248, 48, 'Smoke plum', '#3f3744', 'Purple', NULL, NULL, NULL, true, 0, NULL),
	(249, 48, 'Olive', '#6e6f38', 'Green', NULL, NULL, NULL, true, 1, NULL),
	(250, 48, 'Black', '#1e2226', 'Black', NULL, NULL, NULL, true, 2, NULL);
INSERT INTO public.variants VALUES
	(251, 49, 'Red', '#8e1521', 'Red', NULL, NULL, NULL, true, 0, NULL),
	(252, 50, 'Olive', '#8b8a63', 'Green', '40', NULL, NULL, true, 0, NULL),
	(253, 50, 'Olive', '#8b8a63', 'Green', '41', NULL, NULL, true, 1, NULL),
	(254, 50, 'Olive', '#8b8a63', 'Green', '42', NULL, NULL, true, 2, NULL),
	(255, 50, 'Olive', '#8b8a63', 'Green', '43', NULL, NULL, true, 3, NULL),
	(256, 50, 'Olive', '#8b8a63', 'Green', '44', NULL, NULL, true, 4, NULL),
	(257, 51, 'Yellow', '#efcf27', 'Yellow', NULL, NULL, NULL, true, 0, NULL),
	(258, 51, 'Sky & white', '#a9d9ea', 'Blue', NULL, NULL, NULL, true, 1, NULL),
	(259, 52, 'Red', '#7c1420', 'Red', NULL, NULL, NULL, true, 0, NULL),
	(260, 53, 'Blue', '#8fb1cf', 'Blue', '40', NULL, NULL, true, 0, NULL),
	(261, 53, 'Blue', '#8fb1cf', 'Blue', '41', NULL, NULL, true, 1, NULL),
	(262, 53, 'Blue', '#8fb1cf', 'Blue', '42', NULL, NULL, true, 2, NULL),
	(263, 53, 'Blue', '#8fb1cf', 'Blue', '43', NULL, NULL, true, 3, NULL),
	(264, 53, 'Blue', '#8fb1cf', 'Blue', '44', NULL, NULL, true, 4, NULL),
	(265, 53, 'Grey', '#a5a6aa', 'Grey', '40', NULL, NULL, true, 5, NULL),
	(266, 53, 'Grey', '#a5a6aa', 'Grey', '41', NULL, NULL, true, 6, NULL),
	(267, 53, 'Grey', '#a5a6aa', 'Grey', '42', NULL, NULL, true, 7, NULL),
	(268, 53, 'Grey', '#a5a6aa', 'Grey', '43', NULL, NULL, true, 8, NULL),
	(269, 53, 'Grey', '#a5a6aa', 'Grey', '44', NULL, NULL, true, 9, NULL),
	(270, 54, 'Ivory', '#e6d6c2', 'White', NULL, NULL, NULL, true, 0, NULL),
	(271, 55, 'Grey', '#54545f', 'Grey', '40', NULL, NULL, true, 0, NULL),
	(272, 55, 'Grey', '#54545f', 'Grey', '41', NULL, NULL, true, 1, NULL),
	(273, 55, 'Grey', '#54545f', 'Grey', '42', NULL, NULL, true, 2, NULL),
	(274, 55, 'Grey', '#54545f', 'Grey', '43', NULL, NULL, true, 3, NULL),
	(275, 55, 'Grey', '#54545f', 'Grey', '44', NULL, NULL, true, 4, NULL),
	(276, 55, 'Beige', '#b3a37e', 'Beige', '40', NULL, NULL, true, 5, NULL),
	(277, 55, 'Beige', '#b3a37e', 'Beige', '41', NULL, NULL, true, 6, NULL),
	(278, 55, 'Beige', '#b3a37e', 'Beige', '42', NULL, NULL, true, 7, NULL),
	(279, 55, 'Beige', '#b3a37e', 'Beige', '43', NULL, NULL, true, 8, NULL),
	(280, 55, 'Beige', '#b3a37e', 'Beige', '44', NULL, NULL, true, 9, NULL),
	(281, 56, 'Chestnut', '#7d3a1c', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(282, 57, 'Stone', '#c3bfb8', 'Grey', '40', NULL, NULL, true, 0, NULL),
	(283, 57, 'Stone', '#c3bfb8', 'Grey', '41', NULL, NULL, true, 1, NULL),
	(284, 57, 'Stone', '#c3bfb8', 'Grey', '42', NULL, NULL, true, 2, NULL),
	(285, 57, 'Stone', '#c3bfb8', 'Grey', '43', NULL, NULL, true, 3, NULL),
	(286, 57, 'Stone', '#c3bfb8', 'Grey', '44', NULL, NULL, true, 4, NULL),
	(287, 58, 'Tan', '#9a4e2a', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(288, 58, 'Teal', '#15807a', 'Green', NULL, NULL, NULL, true, 1, NULL),
	(289, 58, 'Taupe', '#6d5a4b', 'Brown', NULL, NULL, NULL, true, 2, NULL),
	(290, 58, 'Black', '#1a1c20', 'Black', NULL, NULL, NULL, true, 3, NULL),
	(291, 58, 'Burgundy', '#5c2434', 'Red', NULL, NULL, NULL, true, 4, NULL),
	(292, 59, 'Black & red', '#b21a26', 'Red', '40', NULL, NULL, true, 0, NULL),
	(293, 59, 'Black & red', '#b21a26', 'Red', '41', NULL, NULL, true, 1, NULL),
	(294, 59, 'Black & red', '#b21a26', 'Red', '42', NULL, NULL, true, 2, NULL),
	(295, 59, 'Black & red', '#b21a26', 'Red', '43', NULL, NULL, true, 3, NULL),
	(296, 59, 'Black & red', '#b21a26', 'Red', '44', NULL, NULL, true, 4, NULL),
	(297, 60, 'Camel', '#8d6a4b', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(298, 60, 'Pink', '#d9a3a3', 'Pink', NULL, NULL, NULL, true, 1, NULL),
	(299, 60, 'Ivory', '#d9d4c8', 'White', NULL, NULL, NULL, true, 2, NULL),
	(300, 60, 'Black', '#1c1c1c', 'Black', NULL, NULL, NULL, true, 3, NULL);
INSERT INTO public.variants VALUES
	(301, 60, 'Brown', '#71402a', 'Brown', NULL, NULL, NULL, true, 4, NULL),
	(302, 60, 'Grey', '#adb3b8', 'Grey', NULL, NULL, NULL, true, 5, NULL),
	(303, 61, 'Black & white', '#24252b', 'Black', '40', NULL, NULL, true, 0, NULL),
	(304, 61, 'Black & white', '#24252b', 'Black', '41', NULL, NULL, true, 1, NULL),
	(305, 61, 'Black & white', '#24252b', 'Black', '42', NULL, NULL, true, 2, NULL),
	(306, 61, 'Black & white', '#24252b', 'Black', '43', NULL, NULL, true, 3, NULL),
	(307, 61, 'Black & white', '#24252b', 'Black', '44', NULL, NULL, true, 4, NULL),
	(308, 62, 'Burgundy', '#4a1220', 'Red', NULL, NULL, NULL, true, 0, NULL),
	(309, 62, 'Black', '#171717', 'Black', NULL, NULL, NULL, true, 1, NULL),
	(310, 62, 'Ivory', '#ddd5c4', 'White', NULL, NULL, NULL, true, 2, NULL),
	(311, 62, 'Blue', '#86a9b5', 'Blue', NULL, NULL, NULL, true, 3, NULL),
	(312, 62, 'Brown', '#4a3426', 'Brown', NULL, NULL, NULL, true, 4, NULL),
	(313, 62, 'Pink', '#cf9a94', 'Pink', NULL, NULL, NULL, true, 5, NULL),
	(314, 62, 'Honey', '#c9a064', 'Yellow', NULL, NULL, NULL, true, 6, NULL),
	(315, 63, 'Black', '#211f1e', 'Black', '40', NULL, NULL, true, 0, NULL),
	(316, 63, 'Black', '#211f1e', 'Black', '41', NULL, NULL, true, 1, NULL),
	(317, 63, 'Black', '#211f1e', 'Black', '42', NULL, NULL, true, 2, NULL),
	(318, 63, 'Black', '#211f1e', 'Black', '43', NULL, NULL, true, 3, NULL),
	(319, 63, 'Black', '#211f1e', 'Black', '44', NULL, NULL, true, 4, NULL),
	(320, 64, 'Ivory', '#ded3c2', 'White', NULL, NULL, NULL, true, 0, NULL),
	(321, 64, 'Camel', '#b98757', 'Brown', NULL, NULL, NULL, true, 1, NULL),
	(322, 64, 'Black', '#1f1f1f', 'Black', NULL, NULL, NULL, true, 2, NULL),
	(323, 65, 'Tan', '#8a4522', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(324, 65, 'Black', '#161616', 'Black', NULL, NULL, NULL, true, 1, NULL),
	(325, 65, 'White', '#ecebe4', 'White', NULL, NULL, NULL, true, 2, NULL),
	(326, 65, 'Blue', '#8ba0b0', 'Blue', NULL, NULL, NULL, true, 3, NULL),
	(327, 65, 'Red', '#c0141b', 'Red', NULL, NULL, NULL, true, 4, NULL),
	(328, 65, 'Nude', '#dcb99b', 'Beige', NULL, NULL, NULL, true, 5, NULL),
	(329, 65, 'Orange', '#e8551a', 'Orange', NULL, NULL, NULL, true, 6, NULL),
	(330, 65, 'Blush', '#f3d5cb', 'Pink', NULL, NULL, NULL, true, 7, NULL),
	(331, 66, 'Green blossom', '#2f5a3a', 'Green', NULL, NULL, NULL, true, 0, NULL),
	(332, 66, 'Water garden', '#2f5f9a', 'Blue', NULL, NULL, NULL, true, 1, NULL),
	(333, 66, 'Golden peony', '#a4517e', 'Yellow', NULL, NULL, NULL, true, 2, NULL),
	(334, 66, 'Red peony', '#a83a1c', 'Red', NULL, NULL, NULL, true, 3, NULL),
	(335, 66, 'Old gold', '#94701e', 'Yellow', NULL, NULL, NULL, true, 4, NULL),
	(336, 66, 'Dusty rose', '#a4686a', 'Pink', NULL, NULL, NULL, true, 5, NULL),
	(337, 66, 'Lotus teal', '#2d6b70', 'Green', NULL, NULL, NULL, true, 6, NULL),
	(338, 66, 'Violet', '#6a45b0', 'Purple', NULL, NULL, NULL, true, 7, NULL),
	(339, 66, 'White orchid', '#e6dfe0', 'White', NULL, NULL, NULL, true, 8, NULL),
	(340, 66, 'Midnight maple', '#2a1822', 'Black', NULL, NULL, NULL, true, 9, NULL),
	(341, 66, 'Ink peony', '#3b3252', 'Purple', NULL, NULL, NULL, true, 10, NULL),
	(342, 66, 'Autumn palace', '#cfc4ba', 'Beige', NULL, NULL, NULL, true, 11, NULL),
	(343, 66, 'Ochre branch', '#a8812f', 'Brown', NULL, NULL, NULL, true, 12, NULL),
	(344, 66, 'Persimmon', '#e6dcc8', 'Beige', NULL, NULL, NULL, true, 13, NULL),
	(345, 66, 'Black pomegranate', '#1c1614', 'Black', NULL, NULL, NULL, true, 14, NULL),
	(346, 66, 'Ivory bloom', '#ddd8c8', 'White', NULL, NULL, NULL, true, 15, NULL),
	(347, 67, 'Tan', '#a87a5c', 'Brown', NULL, NULL, NULL, true, 0, NULL),
	(348, 67, 'Taupe', '#a8978a', 'Brown', NULL, NULL, NULL, true, 1, NULL),
	(349, 67, 'Dusty pink', '#b59485', 'Pink', NULL, NULL, NULL, true, 2, NULL),
	(350, 67, 'Black', '#262626', 'Black', NULL, NULL, NULL, true, 3, NULL);
INSERT INTO public.variants VALUES
	(351, 67, 'Ivory', '#e2dfda', 'White', NULL, NULL, NULL, true, 4, NULL),
	(352, 68, 'Black', '#2b2b2b', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(353, 68, 'Brown', '#8a5a35', 'Brown', NULL, NULL, NULL, true, 1, NULL),
	(354, 68, 'Blue', '#7ba0c4', 'Blue', NULL, NULL, NULL, true, 2, NULL),
	(355, 68, 'Pink', '#dfa0ac', 'Pink', NULL, NULL, NULL, true, 3, NULL),
	(356, 69, 'Ivory', '#e4dccb', 'White', NULL, NULL, NULL, true, 0, NULL),
	(357, 69, 'Pink', '#e09aa0', 'Pink', NULL, NULL, NULL, true, 1, NULL),
	(358, 69, 'Black', '#1e2028', 'Black', NULL, NULL, NULL, true, 2, NULL),
	(359, 70, 'Lilac', '#b9a1cf', 'Purple', NULL, NULL, NULL, true, 0, NULL),
	(360, 70, 'Blue', '#1f4fc4', 'Blue', NULL, NULL, NULL, true, 1, NULL),
	(361, 70, 'Aqua', '#62b8b8', 'Blue', NULL, NULL, NULL, true, 2, NULL),
	(362, 70, 'Red', '#e2351f', 'Red', NULL, NULL, NULL, true, 3, NULL),
	(363, 70, 'Green', '#157a3a', 'Green', NULL, NULL, NULL, true, 4, NULL),
	(364, 70, 'Coral', '#f07f85', 'Pink', NULL, NULL, NULL, true, 5, NULL),
	(365, 71, 'Black', '#201f1e', 'Black', NULL, NULL, NULL, true, 0, NULL),
	(366, 71, 'Cream', '#dccdaa', 'Beige', NULL, NULL, NULL, true, 1, NULL),
	(367, 72, 'Lilac bow', '#b7a3c8', 'Purple', NULL, NULL, NULL, true, 0, NULL),
	(368, 72, 'Black bow', '#1a1a1f', 'Black', NULL, NULL, NULL, true, 1, NULL),
	(369, 72, 'Blue bow', '#a9c3dc', 'Blue', NULL, NULL, NULL, true, 2, NULL),
	(370, 72, 'Brown bow', '#d8c8b0', 'Brown', NULL, NULL, NULL, true, 3, NULL),
	(371, 72, 'Cherry', '#c8504a', 'Red', NULL, NULL, NULL, true, 4, NULL),
	(372, 72, 'Strawberry', '#e4d2c2', 'Beige', NULL, NULL, NULL, true, 5, NULL),
	(373, 72, 'Rosebud', '#cfa24a', 'Pink', NULL, NULL, NULL, true, 6, NULL),
	(374, 72, 'Bluebell', '#8aa8bf', 'Blue', NULL, NULL, NULL, true, 7, NULL),
	(375, 72, 'Pink floral', '#e8c5c9', 'Pink', NULL, NULL, NULL, true, 8, NULL),
	(376, 72, 'Tulip', '#dd9a55', 'Brown', NULL, NULL, NULL, true, 9, NULL),
	(377, 72, 'Blush sprig', '#f0dcd8', 'Pink', NULL, NULL, NULL, true, 10, NULL),
	(378, 72, 'Olive sprig', '#a9a88a', 'Green', NULL, NULL, NULL, true, 11, NULL),
	(379, 72, 'Navy sprig', '#5c6685', 'Blue', NULL, NULL, NULL, true, 12, NULL),
	(380, 73, 'Pink', '#d98f98', 'Pink', NULL, NULL, NULL, true, 0, NULL),
	(381, 73, 'Blue', '#4d79ab', 'Blue', NULL, NULL, NULL, true, 1, NULL),
	(382, 73, 'Black', '#4d5365', 'Black', NULL, NULL, NULL, true, 2, NULL),
	(383, 73, 'Olive', '#8d9471', 'Green', NULL, NULL, NULL, true, 3, NULL),
	(384, 73, 'Yellow', '#e6cf62', 'Yellow', NULL, NULL, NULL, true, 4, NULL);
INSERT INTO public.pages VALUES
	('about', 'About Ameera Luxe', 'Ameera Luxe is a fashion, fragrance and lifestyle shop in Dhaka. We choose bags, three pieces, panjabi, shoes and accessories one design at a time, and we show each one as clearly as we can so that you know what will arrive at your door.
## How we work
Every order is confirmed by phone or WhatsApp before it is packed. If a colour or size you chose is not available, we tell you then, before anything is sent.
## Visit the showroom
43/4 Dholpur, Golapbag, Dhaka, Bangladesh. Message us on WhatsApp before you travel and we will have the pieces you like ready to see.', '2026-12-23 06:59:18.828658+00'),
	('delivery', 'Delivery information', 'We deliver throughout Bangladesh. Any delivery charge is always shown at checkout before you confirm your order.
{{delivery_rates}}
## What happens after you order
1. You receive an order number straight away.
2. We call or message you to confirm the items, colour, size and address.
3. We pack and hand your parcel to the courier.
4. You can follow each step on the order tracking page.
## Cash on delivery
You can pay in cash when the parcel arrives. Please keep your phone switched on so the courier can reach you.', '2026-12-23 06:59:18.828658+00'),
	('returns', 'Return & exchange policy', 'If something is wrong with your order, tell us as soon as it arrives and we will put it right.
## When we exchange or refund
- The item arrived damaged or faulty.
- You received a different product, colour or size from the one confirmed.
## How to ask
Send your order number and clear photos to us on WhatsApp. Please keep the item unused, with its original packaging and tags, until we reply.
## What we cannot take back
For hygiene reasons, opened fragrances and worn hair accessories cannot be returned unless they are faulty.', '2026-12-23 06:59:18.828658+00'),
	('privacy', 'Privacy policy', 'This page explains what we collect and why.
## What we collect
When you order, we ask for your name, phone number, delivery address and any notes you add. If you create an account, we also store your password in a scrambled form that we cannot read.
## How we use it
We use these details to confirm, deliver and support your order. We share your name, phone number and address with the courier who delivers it. Online payments are handled by the payment provider; we never see your PIN or card number.
## Cookies and measurement
We use a cookie to keep you signed in, and your browser''s storage to remember your bag and wishlist. If we switch on Google or Meta measurement tools, they collect information about visits to help us understand which adverts work.
## Your choices
Message us on WhatsApp to see, correct or delete the details we hold about you.', '2026-12-23 06:59:18.828658+00'),
	('terms', 'Terms & conditions', 'By ordering from Ameera Luxe you agree to these terms.
## Orders
Your order is a request to buy. It is accepted when we confirm it by phone or message. We may decline an order if an item is unavailable, or if we cannot reach you.
## Prices
Prices are in Bangladeshi Taka. The total shown at checkout, including delivery, is the total you pay.
## Product pictures
We try to show colours accurately. Screens and lighting vary, so small differences are possible.
## Payment
You can pay by cash on delivery, or by the online methods shown at checkout. An online payment is complete only when the payment provider confirms it to us.', '2026-12-23 06:59:18.828658+00');
INSERT INTO public.product_images VALUES
	(1, 1, '/products/woven-knot-clutch-1.webp', 'Black', 'Woven Knot Clutch in black', 800, 800, true, 0),
	(2, 1, '/products/woven-knot-clutch-2.webp', 'Black', 'Woven Knot Clutch in black', 1027, 780, false, 1),
	(3, 1, '/products/woven-knot-clutch-3.webp', 'Burgundy', 'Woven Knot Clutch in burgundy', 600, 800, true, 2),
	(4, 1, '/products/woven-knot-clutch-4.webp', 'Burgundy', 'Woven Knot Clutch in burgundy', 748, 678, false, 3),
	(5, 1, '/products/woven-knot-clutch-5.webp', 'Coffee', 'Woven Knot Clutch in coffee', 800, 800, true, 4),
	(6, 1, '/products/woven-knot-clutch-6.webp', 'Forest', 'Woven Knot Clutch in forest', 800, 800, true, 5),
	(7, 1, '/products/woven-knot-clutch-7.webp', 'Tan', 'Woven Knot Clutch in tan', 800, 800, true, 6),
	(8, 1, '/products/woven-knot-clutch-8.webp', 'Sky blue', 'Woven Knot Clutch in sky blue', 800, 800, true, 7),
	(9, 1, '/products/woven-knot-clutch-9.webp', 'Grey', 'Woven Knot Clutch in grey', 800, 800, true, 8),
	(10, 1, '/products/woven-knot-clutch-10.webp', 'Silver', 'Woven Knot Clutch in silver', 800, 800, true, 9),
	(11, 1, '/products/woven-knot-clutch-11.webp', 'Gold', 'Woven Knot Clutch in gold', 800, 800, true, 10),
	(12, 2, '/products/emerald-lattice-three-piece-1.webp', 'Emerald', 'Emerald Lattice Three Piece in emerald', 1067, 1600, false, 0),
	(13, 2, '/products/emerald-lattice-three-piece-2.webp', 'Emerald', 'Emerald Lattice Three Piece in emerald', 1067, 1600, false, 1),
	(14, 2, '/products/emerald-lattice-three-piece-3.webp', 'Emerald', 'Emerald Lattice Three Piece in emerald', 1067, 1600, false, 2),
	(15, 3, '/products/ajwah-attar-1.webp', NULL, 'Ajwah attar bottle with a gold cap', 531, 664, false, 0),
	(16, 4, '/products/textured-panjabi-1.webp', 'Rosewood', 'Textured Panjabi in rosewood', 573, 1072, false, 0),
	(17, 4, '/products/textured-panjabi-2.webp', 'Rosewood', 'Textured Panjabi in rosewood', 248, 238, false, 1),
	(18, 4, '/products/textured-panjabi-3.webp', 'Rosewood', 'Textured Panjabi in rosewood', 248, 248, false, 2),
	(19, 4, '/products/textured-panjabi-4.webp', 'Charcoal', 'Textured Panjabi in charcoal', 573, 1072, false, 3),
	(20, 4, '/products/textured-panjabi-5.webp', 'Charcoal', 'Textured Panjabi in charcoal', 248, 238, false, 4),
	(21, 4, '/products/textured-panjabi-6.webp', 'Charcoal', 'Textured Panjabi in charcoal', 248, 248, false, 5),
	(22, 4, '/products/textured-panjabi-7.webp', 'Plum', 'Textured Panjabi in plum', 573, 1072, false, 6),
	(23, 4, '/products/textured-panjabi-8.webp', 'Plum', 'Textured Panjabi in plum', 248, 238, false, 7),
	(24, 4, '/products/textured-panjabi-9.webp', 'Plum', 'Textured Panjabi in plum', 248, 248, false, 8),
	(25, 4, '/products/textured-panjabi-10.webp', 'Silver grey', 'Textured Panjabi in silver grey', 573, 1072, false, 9),
	(26, 4, '/products/textured-panjabi-11.webp', 'Silver grey', 'Textured Panjabi in silver grey', 248, 238, false, 10),
	(27, 4, '/products/textured-panjabi-12.webp', 'Silver grey', 'Textured Panjabi in silver grey', 248, 248, false, 11),
	(28, 4, '/products/textured-panjabi-13.webp', 'White', 'Textured Panjabi in white', 573, 1072, false, 12),
	(29, 4, '/products/textured-panjabi-14.webp', 'White', 'Textured Panjabi in white', 248, 238, false, 13),
	(30, 4, '/products/textured-panjabi-15.webp', 'White', 'Textured Panjabi in white', 248, 248, false, 14),
	(31, 5, '/products/side-zip-loafer-1.webp', 'Brown', 'Side-Zip Loafer in brown', 1086, 1057, false, 0),
	(32, 5, '/products/side-zip-loafer-2.webp', 'Black', 'Side-Zip Loafer in black', 1086, 782, false, 1),
	(33, 5, '/products/side-zip-loafer-3.webp', 'Grey', 'Side-Zip Loafer in grey', 1086, 1129, false, 2),
	(34, 6, '/products/croc-embossed-satchel-set-1.webp', 'Navy', 'Croc-Embossed Satchel Set in navy', 1080, 1080, false, 0),
	(35, 6, '/products/croc-embossed-satchel-set-2.webp', 'Black', 'Croc-Embossed Satchel Set in black', 1080, 1080, false, 1),
	(36, 6, '/products/croc-embossed-satchel-set-3.webp', 'Red', 'Croc-Embossed Satchel Set in red', 1080, 1080, false, 2),
	(37, 6, '/products/croc-embossed-satchel-set-4.webp', 'Brown', 'Croc-Embossed Satchel Set in brown', 1080, 1080, false, 3),
	(38, 6, '/products/croc-embossed-satchel-set-5.webp', 'Taupe', 'Croc-Embossed Satchel Set in taupe', 1080, 1080, false, 4),
	(39, 6, '/products/croc-embossed-satchel-set-6.webp', 'White', 'Croc-Embossed Satchel Set in white', 1080, 1080, false, 5),
	(40, 6, '/products/croc-embossed-satchel-set-7.webp', 'Pink', 'Croc-Embossed Satchel Set in pink', 1080, 1080, false, 6),
	(41, 7, '/products/coral-blossom-three-piece-1.webp', 'Coral', 'Coral Blossom Three Piece in coral', 1067, 1600, false, 0),
	(42, 7, '/products/coral-blossom-three-piece-2.webp', 'Coral', 'Coral Blossom Three Piece in coral', 1067, 1600, false, 1),
	(43, 7, '/products/coral-blossom-three-piece-3.webp', 'Coral', 'Coral Blossom Three Piece in coral', 1067, 1600, false, 2),
	(44, 8, '/products/mariym-attar-1.webp', NULL, 'Mariym attar bottle with a gold cap', 531, 664, false, 0),
	(45, 9, '/products/woven-trim-court-sneaker-1.webp', 'Brown', 'Woven-Trim Court Sneaker in brown', 640, 800, false, 0),
	(46, 9, '/products/woven-trim-court-sneaker-2.webp', 'Brown', 'Woven-Trim Court Sneaker in brown', 640, 800, false, 1),
	(47, 9, '/products/woven-trim-court-sneaker-3.webp', 'Brown', 'Woven-Trim Court Sneaker in brown', 1024, 807, false, 2),
	(48, 9, '/products/woven-trim-court-sneaker-4.webp', 'Black', 'Woven-Trim Court Sneaker in black', 640, 800, false, 3),
	(49, 9, '/products/woven-trim-court-sneaker-5.webp', 'Black', 'Woven-Trim Court Sneaker in black', 640, 800, false, 4),
	(50, 10, '/products/satin-polka-bow-claw-1.webp', 'Ivory & black', 'Satin Polka Bow Claw in ivory & black', 1203, 896, false, 0);
INSERT INTO public.product_images VALUES
	(51, 11, '/products/patterned-tote-set-1.webp', 'Green', 'Patterned Tote Set in green', 1200, 1200, false, 0),
	(52, 11, '/products/patterned-tote-set-2.webp', 'Black', 'Patterned Tote Set in black', 1200, 1200, false, 1),
	(53, 11, '/products/patterned-tote-set-3.webp', 'Blue', 'Patterned Tote Set in blue', 1200, 1200, false, 2),
	(54, 11, '/products/patterned-tote-set-4.webp', 'Beige', 'Patterned Tote Set in beige', 1200, 1200, false, 3),
	(55, 11, '/products/patterned-tote-set-5.webp', 'Pink', 'Patterned Tote Set in pink', 1200, 1200, false, 4),
	(56, 12, '/products/amber-folk-three-piece-1.webp', 'Amber', 'Amber Folk Three Piece in amber', 1067, 1600, false, 0),
	(57, 12, '/products/amber-folk-three-piece-2.webp', 'Amber', 'Amber Folk Three Piece in amber', 1067, 1600, false, 1),
	(58, 12, '/products/amber-folk-three-piece-3.webp', 'Amber', 'Amber Folk Three Piece in amber', 1067, 1600, false, 2),
	(59, 13, '/products/classic-panjabi-1.webp', 'White', 'Classic Panjabi in white', 573, 1072, false, 0),
	(60, 13, '/products/classic-panjabi-2.webp', 'White', 'Classic Panjabi in white', 248, 238, false, 1),
	(61, 13, '/products/classic-panjabi-3.webp', 'White', 'Classic Panjabi in white', 248, 248, false, 2),
	(62, 13, '/products/classic-panjabi-4.webp', 'Aubergine', 'Classic Panjabi in aubergine', 573, 1072, false, 3),
	(63, 13, '/products/classic-panjabi-5.webp', 'Aubergine', 'Classic Panjabi in aubergine', 248, 238, false, 4),
	(64, 13, '/products/classic-panjabi-6.webp', 'Aubergine', 'Classic Panjabi in aubergine', 248, 248, false, 5),
	(65, 14, '/products/horsebit-driver-1.webp', 'Black', 'Metal-Bar Driver in black', 898, 869, false, 0),
	(66, 15, '/products/everyday-laptop-backpack-1.webp', 'Grey', 'Everyday Laptop Backpack in grey', 800, 800, false, 0),
	(67, 15, '/products/everyday-laptop-backpack-2.webp', 'Grey', 'Everyday Laptop Backpack in grey', 854, 909, false, 1),
	(68, 15, '/products/everyday-laptop-backpack-3.webp', 'Navy', 'Everyday Laptop Backpack in navy', 800, 800, true, 2),
	(69, 15, '/products/everyday-laptop-backpack-4.webp', 'Navy', 'Everyday Laptop Backpack in navy', 851, 909, false, 3),
	(70, 15, '/products/everyday-laptop-backpack-5.webp', 'Black', 'Everyday Laptop Backpack in black', 800, 800, false, 4),
	(71, 15, '/products/everyday-laptop-backpack-6.webp', 'Black', 'Everyday Laptop Backpack in black', 851, 909, false, 5),
	(72, 16, '/products/mask-mosallat-attar-1.webp', NULL, 'Mask Mosallat attar bottle with a gold cap', 532, 665, false, 0),
	(73, 17, '/products/curved-shoulder-bag-1.webp', 'Camel', 'Curved Shoulder Bag in camel', 800, 800, false, 0),
	(74, 17, '/products/curved-shoulder-bag-2.webp', 'Black', 'Curved Shoulder Bag in black', 800, 800, false, 1),
	(75, 17, '/products/curved-shoulder-bag-3.webp', 'Chestnut', 'Curved Shoulder Bag in chestnut', 800, 800, false, 2),
	(76, 17, '/products/curved-shoulder-bag-4.webp', 'Espresso', 'Curved Shoulder Bag in espresso', 800, 800, false, 3),
	(77, 17, '/products/curved-shoulder-bag-5.webp', 'Grey', 'Curved Shoulder Bag in grey', 800, 800, false, 4),
	(78, 17, '/products/curved-shoulder-bag-6.webp', 'Tan', 'Curved Shoulder Bag in tan', 800, 800, false, 5),
	(79, 18, '/products/pistachio-embroidered-three-piece-1.webp', 'Pistachio', 'Pistachio Two Piece in pistachio', 1067, 1600, false, 0),
	(80, 18, '/products/pistachio-embroidered-three-piece-2.webp', 'Pistachio', 'Pistachio Two Piece in pistachio', 1067, 1600, false, 1),
	(81, 18, '/products/pistachio-embroidered-three-piece-3.webp', 'Pistachio', 'Pistachio Two Piece in pistachio', 1067, 1600, false, 2),
	(82, 19, '/products/penny-slip-on-1.webp', 'Tan', 'Penny Slip-On in tan', 1055, 673, false, 0),
	(83, 19, '/products/penny-slip-on-2.webp', 'Black', 'Penny Slip-On in black', 1055, 757, false, 1),
	(84, 20, '/products/mini-sling-backpack-1.webp', 'Black', 'Mini Sling Backpack in black', 800, 800, false, 0),
	(85, 20, '/products/mini-sling-backpack-2.webp', 'Cream', 'Mini Sling Backpack in cream', 800, 800, false, 1),
	(86, 21, '/products/relaxed-carry-satchel-1.webp', 'Black', 'Relaxed Carry Satchel in black', 1050, 857, false, 0),
	(87, 21, '/products/relaxed-carry-satchel-2.webp', 'Burgundy', 'Relaxed Carry Satchel in burgundy', 1050, 857, false, 1),
	(88, 21, '/products/relaxed-carry-satchel-3.webp', 'Coffee', 'Relaxed Carry Satchel in coffee', 1050, 857, false, 2),
	(89, 21, '/products/relaxed-carry-satchel-4.webp', 'Tan', 'Relaxed Carry Satchel in tan', 1050, 857, false, 3),
	(90, 22, '/products/vamper-blood-attar-1.webp', NULL, 'Vamper Blood attar bottle with a gold cap', 531, 664, false, 0),
	(91, 23, '/products/indigo-paisley-three-piece-1.webp', 'Indigo', 'Indigo Paisley Three Piece in indigo', 1067, 1600, false, 0),
	(92, 23, '/products/indigo-paisley-three-piece-2.webp', 'Indigo', 'Indigo Paisley Three Piece in indigo', 1067, 1600, false, 1),
	(93, 23, '/products/indigo-paisley-three-piece-3.webp', 'Indigo', 'Indigo Paisley Three Piece in indigo', 1067, 1600, false, 2),
	(94, 23, '/products/indigo-paisley-three-piece-4.webp', 'Indigo', 'Indigo Paisley Three Piece in indigo', 1067, 1600, false, 3),
	(95, 24, '/products/zip-ankle-shoe-1.webp', 'Sand', 'Zip Ankle Shoe in sand', 1028, 908, false, 0),
	(96, 24, '/products/zip-ankle-shoe-2.webp', 'Sand', 'Zip Ankle Shoe in sand', 800, 800, false, 1),
	(97, 24, '/products/zip-ankle-shoe-3.webp', 'Black', 'Zip Ankle Shoe in black', 1123, 994, false, 2),
	(98, 24, '/products/zip-ankle-shoe-4.webp', 'Black', 'Zip Ankle Shoe in black', 800, 800, false, 3),
	(99, 24, '/products/zip-ankle-shoe-5.webp', 'Grey', 'Zip Ankle Shoe in grey', 1123, 994, false, 4),
	(100, 24, '/products/zip-ankle-shoe-6.webp', 'Grey', 'Zip Ankle Shoe in grey', 800, 800, false, 5);
INSERT INTO public.product_images VALUES
	(101, 25, '/products/flat-oval-hair-clip-1.webp', 'Coffee', 'Flat Oval Hair Clip in coffee', 1024, 858, false, 0),
	(102, 25, '/products/flat-oval-hair-clip-2.webp', 'Black', 'Flat Oval Hair Clip in black', 1024, 858, false, 1),
	(103, 25, '/products/flat-oval-hair-clip-3.webp', 'Champagne', 'Flat Oval Hair Clip in champagne', 1152, 858, false, 2),
	(104, 25, '/products/flat-oval-hair-clip-4.webp', 'Ivory', 'Flat Oval Hair Clip in ivory', 1024, 858, false, 3),
	(105, 25, '/products/flat-oval-hair-clip-5.webp', 'Apricot', 'Flat Oval Hair Clip in apricot', 1024, 858, false, 4),
	(106, 26, '/products/rose-charm-boston-bag-1.webp', 'Tan', 'Rose Charm Boston Bag in tan', 800, 800, false, 0),
	(107, 26, '/products/rose-charm-boston-bag-2.webp', 'Olive', 'Rose Charm Boston Bag in olive', 800, 800, false, 1),
	(108, 26, '/products/rose-charm-boston-bag-3.webp', 'Black', 'Rose Charm Boston Bag in black', 800, 800, false, 2),
	(109, 26, '/products/rose-charm-boston-bag-4.webp', 'Red', 'Rose Charm Boston Bag in red', 800, 800, false, 3),
	(110, 26, '/products/rose-charm-boston-bag-5.webp', 'Rose', 'Rose Charm Boston Bag in rose', 800, 800, false, 4),
	(111, 27, '/products/cream-lilac-three-piece-1.webp', 'Cream', 'Cream & Lilac Three Piece in cream', 1067, 1600, false, 0),
	(112, 27, '/products/cream-lilac-three-piece-2.webp', 'Cream', 'Cream & Lilac Three Piece in cream', 1067, 1600, false, 1),
	(113, 28, '/products/panelled-street-sneaker-1.webp', 'Off-white', 'Panelled Street Sneaker in off-white', 800, 800, false, 0),
	(114, 28, '/products/panelled-street-sneaker-2.webp', 'Off-white', 'Panelled Street Sneaker in off-white', 800, 800, true, 1),
	(115, 28, '/products/panelled-street-sneaker-3.webp', 'Off-white', 'Panelled Street Sneaker in off-white', 720, 720, false, 2),
	(116, 28, '/products/panelled-street-sneaker-4.webp', 'Black', 'Panelled Street Sneaker in black', 800, 800, false, 3),
	(117, 29, '/products/amir-al-oud-attar-1.webp', NULL, 'Amir Al Oud attar bottle with a gold cap', 531, 664, false, 0),
	(118, 30, '/products/loop-hair-claw-1.webp', 'Black', 'Loop Hair Claw in black', 1152, 858, false, 0),
	(119, 30, '/products/loop-hair-claw-2.webp', 'Coffee', 'Loop Hair Claw in coffee', 1152, 858, false, 1),
	(120, 30, '/products/loop-hair-claw-3.webp', 'White', 'Loop Hair Claw in white', 1152, 858, false, 2),
	(121, 30, '/products/loop-hair-claw-4.webp', 'Taupe', 'Loop Hair Claw in taupe', 1152, 858, false, 3),
	(122, 31, '/products/toile-flap-satchel-1.webp', 'Ivory', 'Toile Flap Satchel in ivory', 800, 800, false, 0),
	(123, 31, '/products/toile-flap-satchel-2.webp', 'Blue', 'Toile Flap Satchel in blue', 800, 800, false, 1),
	(124, 31, '/products/toile-flap-satchel-3.webp', 'Black', 'Toile Flap Satchel in black', 800, 800, false, 2),
	(125, 31, '/products/toile-flap-satchel-4.webp', 'Pink', 'Toile Flap Satchel in pink', 800, 800, false, 3),
	(126, 32, '/products/mint-garden-three-piece-1.webp', 'Mint', 'Mint Garden Three Piece in mint', 1400, 1420, false, 0),
	(127, 32, '/products/mint-garden-three-piece-2.webp', 'Mint', 'Mint Garden Three Piece in mint', 1088, 1600, false, 1),
	(128, 32, '/products/mint-garden-three-piece-3.webp', 'Mint', 'Mint Garden Three Piece in mint', 1067, 1600, false, 2),
	(129, 33, '/products/trail-shoe-1.webp', 'Olive', 'Trail Shoe in olive', 800, 800, false, 0),
	(130, 33, '/products/trail-shoe-2.webp', 'Olive', 'Trail Shoe in olive', 800, 800, false, 1),
	(131, 33, '/products/trail-shoe-3.webp', 'Olive', 'Trail Shoe in olive', 941, 807, false, 2),
	(132, 34, '/products/sparkle-bow-hair-clip-1.webp', 'Black', 'Sparkle Bow Hair Clip in black', 1280, 1011, false, 0),
	(133, 35, '/products/wide-strap-crossbody-1.webp', 'Beige', 'Wide-Strap Crossbody in beige', 750, 1000, false, 0),
	(134, 35, '/products/wide-strap-crossbody-2.webp', 'Teal', 'Wide-Strap Crossbody in teal', 750, 1000, false, 1),
	(135, 35, '/products/wide-strap-crossbody-3.webp', 'Black', 'Wide-Strap Crossbody in black', 750, 1000, false, 2),
	(136, 35, '/products/wide-strap-crossbody-4.webp', 'Brown', 'Wide-Strap Crossbody in brown', 896, 838, false, 3),
	(137, 36, '/products/teal-ruffle-three-piece-1.webp', 'Teal', 'Teal Ruffle Three Piece in teal', 831, 1600, false, 0),
	(138, 36, '/products/teal-ruffle-three-piece-2.webp', 'Teal', 'Teal Ruffle Three Piece in teal', 848, 1600, false, 1),
	(139, 36, '/products/teal-ruffle-three-piece-3.webp', 'Teal', 'Teal Ruffle Three Piece in teal', 1150, 1184, false, 2),
	(140, 37, '/products/mesh-trek-shoe-1.webp', 'Black', 'Mesh Trek Shoe in black', 900, 787, false, 0),
	(141, 37, '/products/mesh-trek-shoe-2.webp', 'Khaki', 'Mesh Trek Shoe in khaki', 800, 800, false, 1),
	(142, 37, '/products/mesh-trek-shoe-3.webp', 'Grey', 'Mesh Trek Shoe in grey', 800, 672, false, 2),
	(143, 38, '/products/organza-flower-hair-clip-1.webp', 'Black', 'Organza Flower Hair Clip in black', 1280, 1036, false, 0),
	(144, 39, '/products/scarf-handle-bucket-bag-1.webp', 'Green', 'Scarf-Handle Bucket Bag in green', 1071, 928, false, 0),
	(145, 39, '/products/scarf-handle-bucket-bag-2.webp', 'Green', 'Scarf-Handle Bucket Bag in green', 600, 800, false, 1),
	(146, 39, '/products/scarf-handle-bucket-bag-3.webp', 'Cognac', 'Scarf-Handle Bucket Bag in cognac', 986, 672, false, 2),
	(147, 39, '/products/scarf-handle-bucket-bag-4.webp', 'Cognac', 'Scarf-Handle Bucket Bag in cognac', 600, 800, false, 3),
	(148, 39, '/products/scarf-handle-bucket-bag-5.webp', 'Camel', 'Scarf-Handle Bucket Bag in camel', 600, 800, false, 4),
	(149, 39, '/products/scarf-handle-bucket-bag-6.webp', 'Black', 'Scarf-Handle Bucket Bag in black', 864, 825, false, 5),
	(150, 39, '/products/scarf-handle-bucket-bag-7.webp', 'Black', 'Scarf-Handle Bucket Bag in black', 600, 800, false, 6);
INSERT INTO public.product_images VALUES
	(151, 40, '/products/ivory-rosewood-three-piece-1.webp', 'Ivory', 'Ivory Rosewood Three Piece in ivory', 1067, 1600, false, 0),
	(152, 41, '/products/sculpted-runner-1.webp', 'Black', 'Sculpted Runner in black', 1280, 979, false, 0),
	(153, 41, '/products/sculpted-runner-2.webp', 'Grey', 'Sculpted Runner in grey', 1280, 979, false, 1),
	(154, 42, '/products/crystal-dot-hair-claw-1.webp', 'Burgundy', 'Crystal-Dot Hair Claw in burgundy', 1024, 807, true, 0),
	(155, 42, '/products/crystal-dot-hair-claw-2.webp', 'Tortoise', 'Crystal-Dot Hair Claw in tortoise', 1152, 896, false, 1),
	(156, 42, '/products/crystal-dot-hair-claw-3.webp', 'Pearl', 'Crystal-Dot Hair Claw in pearl', 1242, 953, false, 2),
	(157, 42, '/products/crystal-dot-hair-claw-4.webp', 'Pink', 'Crystal-Dot Hair Claw in pink', 1280, 785, false, 3),
	(158, 42, '/products/crystal-dot-hair-claw-5.webp', 'Cream', 'Crystal-Dot Hair Claw in cream', 1280, 786, false, 4),
	(159, 42, '/products/crystal-dot-hair-claw-6.webp', 'Blue', 'Crystal-Dot Hair Claw in blue', 1280, 792, false, 5),
	(160, 43, '/products/patent-baguette-bag-1.webp', 'Red', 'Patent Baguette Bag in red', 800, 800, false, 0),
	(161, 43, '/products/patent-baguette-bag-2.webp', 'Beige', 'Patent Baguette Bag in beige', 800, 800, false, 1),
	(162, 43, '/products/patent-baguette-bag-3.webp', 'Brown', 'Patent Baguette Bag in brown', 800, 800, false, 2),
	(163, 43, '/products/patent-baguette-bag-4.webp', 'Black', 'Patent Baguette Bag in black', 800, 800, false, 3),
	(164, 43, '/products/patent-baguette-bag-5.webp', 'Green', 'Patent Baguette Bag in green', 800, 800, false, 4),
	(165, 43, '/products/patent-baguette-bag-6.webp', NULL, 'Patent Baguette Bag', 725, 725, false, 5),
	(166, 44, '/products/wave-sole-runner-1.webp', 'Black', 'Wave-Sole Runner in black', 1280, 915, false, 0),
	(167, 45, '/products/round-twist-hair-claw-1.webp', 'Black', 'Round Twist Hair Claw in black', 1152, 832, false, 0),
	(168, 45, '/products/round-twist-hair-claw-2.webp', 'Olive', 'Round Twist Hair Claw in olive', 1152, 832, false, 1),
	(169, 45, '/products/round-twist-hair-claw-3.webp', 'Amber', 'Round Twist Hair Claw in amber', 1152, 832, false, 2),
	(170, 45, '/products/round-twist-hair-claw-4.webp', 'Smoke', 'Round Twist Hair Claw in smoke', 1043, 896, false, 3),
	(171, 46, '/products/round-crossbody-bag-1.webp', 'Black', 'Round Crossbody Bag in black', 973, 793, false, 0),
	(172, 46, '/products/round-crossbody-bag-2.webp', 'Camel', 'Round Crossbody Bag in camel', 973, 793, false, 1),
	(173, 46, '/products/round-crossbody-bag-3.webp', 'Blue', 'Round Crossbody Bag in blue', 973, 793, false, 2),
	(174, 46, '/products/round-crossbody-bag-4.webp', 'Ivory', 'Round Crossbody Bag in ivory', 973, 793, false, 3),
	(175, 46, '/products/round-crossbody-bag-5.webp', 'Orange', 'Round Crossbody Bag in orange', 973, 793, false, 4),
	(176, 47, '/products/gradient-trainer-1.webp', 'Blue', 'Gradient Trainer in blue', 1280, 1043, false, 0),
	(177, 48, '/products/long-curve-hair-claw-1.webp', 'Smoke plum', 'Long Curve Hair Claw in smoke plum', 1098, 960, false, 0),
	(178, 48, '/products/long-curve-hair-claw-2.webp', 'Olive', 'Long Curve Hair Claw in olive', 1280, 986, false, 1),
	(179, 48, '/products/long-curve-hair-claw-3.webp', 'Black', 'Long Curve Hair Claw in black', 1280, 910, false, 2),
	(180, 49, '/products/quilted-scarf-tote-1.webp', 'Red', 'Quilted Scarf Tote in red', 800, 800, true, 0),
	(181, 49, '/products/quilted-scarf-tote-2.webp', 'Red', 'Quilted Scarf Tote in red', 720, 896, false, 1),
	(182, 50, '/products/retro-panel-trainer-1.webp', 'Olive', 'Retro Panel Trainer in olive', 1280, 583, false, 0),
	(183, 51, '/products/football-shirt-keyring-1.webp', 'Yellow', 'Football Shirt Keyring in yellow', 800, 704, false, 0),
	(184, 51, '/products/football-shirt-keyring-2.webp', 'Sky & white', 'Football Shirt Keyring in sky & white', 800, 704, false, 1),
	(185, 52, '/products/heritage-panel-tote-1.webp', 'Red', 'Heritage Panel Tote in red', 800, 800, true, 0),
	(186, 52, '/products/heritage-panel-tote-2.webp', 'Red', 'Heritage Panel Tote in red', 719, 896, false, 1),
	(187, 53, '/products/flame-line-trainer-1.webp', 'Blue', 'Flame-Line Trainer in blue', 1280, 1043, false, 0),
	(188, 53, '/products/flame-line-trainer-2.webp', 'Grey', 'Flame-Line Trainer in grey', 1280, 1043, false, 1),
	(189, 54, '/products/brocade-kiss-lock-bag-1.webp', 'Ivory', 'Brocade Kiss-Lock Bag in ivory', 1024, 933, false, 0),
	(190, 54, '/products/brocade-kiss-lock-bag-2.webp', NULL, 'Brocade Kiss-Lock Bag', 800, 800, false, 1),
	(191, 55, '/products/sock-knit-sneaker-1.webp', 'Grey', 'Sock-Knit Sneaker in grey', 1280, 1024, false, 0),
	(192, 55, '/products/sock-knit-sneaker-2.webp', 'Beige', 'Sock-Knit Sneaker in beige', 1280, 1024, false, 1),
	(193, 56, '/products/structured-croc-top-handle-1.webp', 'Chestnut', 'Structured Croc Top-Handle Bag in chestnut', 750, 1000, false, 0),
	(194, 56, '/products/structured-croc-top-handle-2.webp', 'Chestnut', 'Structured Croc Top-Handle Bag in chestnut', 750, 1000, false, 1),
	(195, 56, '/products/structured-croc-top-handle-3.webp', 'Chestnut', 'Structured Croc Top-Handle Bag in chestnut', 750, 1000, true, 2),
	(196, 56, '/products/structured-croc-top-handle-4.webp', 'Chestnut', 'Structured Croc Top-Handle Bag in chestnut', 750, 1000, true, 3),
	(197, 56, '/products/structured-croc-top-handle-5.webp', 'Chestnut', 'Structured Croc Top-Handle Bag in chestnut', 750, 1000, false, 4),
	(198, 57, '/products/mesh-flow-runner-1.webp', 'Stone', 'Mesh Flow Runner in stone', 1280, 953, true, 0),
	(199, 58, '/products/knot-phone-pouch-1.webp', 'Tan', 'Knot Phone Pouch in tan', 800, 800, false, 0),
	(200, 58, '/products/knot-phone-pouch-2.webp', 'Teal', 'Knot Phone Pouch in teal', 800, 800, false, 1);
INSERT INTO public.product_images VALUES
	(201, 58, '/products/knot-phone-pouch-3.webp', 'Taupe', 'Knot Phone Pouch in taupe', 800, 800, false, 2),
	(202, 58, '/products/knot-phone-pouch-4.webp', 'Black', 'Knot Phone Pouch in black', 800, 800, false, 3),
	(203, 58, '/products/knot-phone-pouch-5.webp', 'Burgundy', 'Knot Phone Pouch in burgundy', 800, 800, false, 4),
	(204, 59, '/products/lace-runner-red-1.webp', 'Black & red', 'Lace Runner, Black & Red in black & red', 1280, 1017, false, 0),
	(205, 60, '/products/scarf-lock-bucket-set-1.webp', 'Camel', 'Scarf & Lock Bucket Set in camel', 800, 800, true, 0),
	(206, 60, '/products/scarf-lock-bucket-set-2.webp', 'Pink', 'Scarf & Lock Bucket Set in pink', 800, 800, true, 1),
	(207, 60, '/products/scarf-lock-bucket-set-3.webp', 'Ivory', 'Scarf & Lock Bucket Set in ivory', 800, 800, true, 2),
	(208, 60, '/products/scarf-lock-bucket-set-4.webp', 'Black', 'Scarf & Lock Bucket Set in black', 800, 800, true, 3),
	(209, 60, '/products/scarf-lock-bucket-set-5.webp', 'Brown', 'Scarf & Lock Bucket Set in brown', 800, 800, true, 4),
	(210, 60, '/products/scarf-lock-bucket-set-6.webp', 'Grey', 'Scarf & Lock Bucket Set in grey', 800, 800, true, 5),
	(211, 61, '/products/lace-runner-white-1.webp', 'Black & white', 'Lace Runner, Black & White in black & white', 1280, 1017, false, 0),
	(212, 62, '/products/quilted-vanity-bag-1.webp', 'Burgundy', 'Quilted Vanity Bag in burgundy', 800, 800, false, 0),
	(213, 62, '/products/quilted-vanity-bag-2.webp', 'Black', 'Quilted Vanity Bag in black', 800, 800, false, 1),
	(214, 62, '/products/quilted-vanity-bag-3.webp', 'Ivory', 'Quilted Vanity Bag in ivory', 800, 800, false, 2),
	(215, 62, '/products/quilted-vanity-bag-4.webp', 'Blue', 'Quilted Vanity Bag in blue', 800, 800, false, 3),
	(216, 62, '/products/quilted-vanity-bag-5.webp', 'Brown', 'Quilted Vanity Bag in brown', 800, 800, false, 4),
	(217, 62, '/products/quilted-vanity-bag-6.webp', 'Pink', 'Quilted Vanity Bag in pink', 800, 800, false, 5),
	(218, 62, '/products/quilted-vanity-bag-7.webp', 'Honey', 'Quilted Vanity Bag in honey', 800, 800, false, 6),
	(219, 63, '/products/retro-suede-look-sneaker-1.webp', 'Black', 'Low Retro Sneaker in black', 1280, 1024, false, 0),
	(220, 64, '/products/pebbled-dome-bag-1.webp', 'Ivory', 'Pebbled Dome Bag in ivory', 1400, 1400, false, 0),
	(221, 64, '/products/pebbled-dome-bag-2.webp', 'Camel', 'Pebbled Dome Bag in camel', 1400, 1400, false, 1),
	(222, 64, '/products/pebbled-dome-bag-3.webp', 'Black', 'Pebbled Dome Bag in black', 1400, 1400, false, 2),
	(223, 65, '/products/half-moon-ring-bag-1.webp', 'Tan', 'Half-Moon Ring Bag in tan', 1400, 1400, true, 0),
	(224, 65, '/products/half-moon-ring-bag-2.webp', 'Black', 'Half-Moon Ring Bag in black', 1400, 1400, true, 1),
	(225, 65, '/products/half-moon-ring-bag-3.webp', 'White', 'Half-Moon Ring Bag in white', 1400, 1400, true, 2),
	(226, 65, '/products/half-moon-ring-bag-4.webp', 'Blue', 'Half-Moon Ring Bag in blue', 1400, 1400, true, 3),
	(227, 65, '/products/half-moon-ring-bag-5.webp', 'Red', 'Half-Moon Ring Bag in red', 1400, 1400, true, 4),
	(228, 65, '/products/half-moon-ring-bag-6.webp', 'Nude', 'Half-Moon Ring Bag in nude', 1400, 1400, true, 5),
	(229, 65, '/products/half-moon-ring-bag-7.webp', 'Orange', 'Half-Moon Ring Bag in orange', 1400, 1400, true, 6),
	(230, 65, '/products/half-moon-ring-bag-8.webp', 'Blush', 'Half-Moon Ring Bag in blush', 1400, 1400, true, 7),
	(231, 66, '/products/silk-print-hobo-1.webp', 'Green blossom', 'Silk-Print Hobo in green blossom', 1280, 1280, false, 0),
	(232, 66, '/products/silk-print-hobo-2.webp', 'Water garden', 'Silk-Print Hobo in water garden', 1280, 1280, false, 1),
	(233, 66, '/products/silk-print-hobo-3.webp', 'Golden peony', 'Silk-Print Hobo in golden peony', 1280, 1280, false, 2),
	(234, 66, '/products/silk-print-hobo-4.webp', 'Red peony', 'Silk-Print Hobo in red peony', 1280, 1280, false, 3),
	(235, 66, '/products/silk-print-hobo-5.webp', 'Old gold', 'Silk-Print Hobo in old gold', 1280, 1280, false, 4),
	(236, 66, '/products/silk-print-hobo-6.webp', 'Dusty rose', 'Silk-Print Hobo in dusty rose', 1280, 1280, false, 5),
	(237, 66, '/products/silk-print-hobo-7.webp', 'Lotus teal', 'Silk-Print Hobo in lotus teal', 1280, 1280, false, 6),
	(238, 66, '/products/silk-print-hobo-8.webp', 'Violet', 'Silk-Print Hobo in violet', 1280, 1280, false, 7),
	(239, 66, '/products/silk-print-hobo-9.webp', 'White orchid', 'Silk-Print Hobo in white orchid', 1280, 1280, false, 8),
	(240, 66, '/products/silk-print-hobo-10.webp', 'Midnight maple', 'Silk-Print Hobo in midnight maple', 1400, 1400, false, 9),
	(241, 66, '/products/silk-print-hobo-11.webp', 'Ink peony', 'Silk-Print Hobo in ink peony', 1117, 1117, false, 10),
	(242, 66, '/products/silk-print-hobo-12.webp', 'Autumn palace', 'Silk-Print Hobo in autumn palace', 800, 800, false, 11),
	(243, 66, '/products/silk-print-hobo-13.webp', 'Ochre branch', 'Silk-Print Hobo in ochre branch', 800, 800, false, 12),
	(244, 66, '/products/silk-print-hobo-14.webp', 'Persimmon', 'Silk-Print Hobo in persimmon', 800, 800, false, 13),
	(245, 66, '/products/silk-print-hobo-15.webp', 'Black pomegranate', 'Silk-Print Hobo in black pomegranate', 800, 800, false, 14),
	(246, 66, '/products/silk-print-hobo-16.webp', 'Ivory bloom', 'Silk-Print Hobo in ivory bloom', 800, 800, false, 15),
	(247, 67, '/products/buckled-carryall-1.webp', 'Tan', 'Buckled Carryall in tan', 1400, 1400, true, 0),
	(248, 67, '/products/buckled-carryall-2.webp', 'Taupe', 'Buckled Carryall in taupe', 1400, 1400, true, 1),
	(249, 67, '/products/buckled-carryall-3.webp', 'Dusty pink', 'Buckled Carryall in dusty pink', 1400, 1400, true, 2),
	(250, 67, '/products/buckled-carryall-4.webp', 'Black', 'Buckled Carryall in black', 1400, 1400, true, 3);
INSERT INTO public.product_images VALUES
	(251, 67, '/products/buckled-carryall-5.webp', 'Ivory', 'Buckled Carryall in ivory', 1400, 1400, true, 4),
	(252, 68, '/products/doodle-print-tote-1.webp', 'Black', 'Doodle-Print Tote in black', 600, 800, false, 0),
	(253, 68, '/products/doodle-print-tote-2.webp', 'Brown', 'Doodle-Print Tote in brown', 600, 800, false, 1),
	(254, 68, '/products/doodle-print-tote-3.webp', 'Blue', 'Doodle-Print Tote in blue', 600, 800, false, 2),
	(255, 68, '/products/doodle-print-tote-4.webp', 'Pink', 'Doodle-Print Tote in pink', 600, 800, false, 3),
	(256, 69, '/products/stitched-lines-tote-1.webp', 'Ivory', 'Stitched Lines Tote in ivory', 800, 736, false, 0),
	(257, 69, '/products/stitched-lines-tote-2.webp', 'Pink', 'Stitched Lines Tote in pink', 800, 736, false, 1),
	(258, 69, '/products/stitched-lines-tote-3.webp', 'Black', 'Stitched Lines Tote in black', 800, 736, false, 2),
	(259, 70, '/products/barrel-sport-bag-1.webp', 'Lilac', 'Barrel Sport Bag in lilac', 800, 800, true, 0),
	(260, 70, '/products/barrel-sport-bag-2.webp', 'Blue', 'Barrel Sport Bag in blue', 800, 800, true, 1),
	(261, 70, '/products/barrel-sport-bag-3.webp', 'Aqua', 'Barrel Sport Bag in aqua', 1400, 841, true, 2),
	(262, 70, '/products/barrel-sport-bag-4.webp', 'Red', 'Barrel Sport Bag in red', 1400, 865, true, 3),
	(263, 70, '/products/barrel-sport-bag-5.webp', 'Green', 'Barrel Sport Bag in green', 1280, 709, true, 4),
	(264, 70, '/products/barrel-sport-bag-6.webp', 'Coral', 'Barrel Sport Bag in coral', 1400, 1400, true, 5),
	(265, 70, '/products/barrel-sport-bag-7.webp', NULL, 'Barrel Sport Bag', 1400, 1400, false, 6),
	(266, 70, '/products/barrel-sport-bag-8.webp', NULL, 'Barrel Sport Bag', 1400, 1400, false, 7),
	(267, 70, '/products/barrel-sport-bag-9.webp', NULL, 'Barrel Sport Bag', 1400, 1400, false, 8),
	(268, 71, '/products/canvas-sling-hobo-1.webp', 'Black', 'Canvas Sling Hobo in black', 800, 800, false, 0),
	(269, 71, '/products/canvas-sling-hobo-2.webp', 'Cream', 'Canvas Sling Hobo in cream', 800, 800, false, 1),
	(270, 72, '/products/campus-print-backpack-1.webp', 'Lilac bow', 'Campus Print Backpack in lilac bow', 1400, 1400, false, 0),
	(271, 72, '/products/campus-print-backpack-2.webp', 'Black bow', 'Campus Print Backpack in black bow', 1400, 1400, false, 1),
	(272, 72, '/products/campus-print-backpack-3.webp', 'Blue bow', 'Campus Print Backpack in blue bow', 1400, 1400, false, 2),
	(273, 72, '/products/campus-print-backpack-4.webp', 'Brown bow', 'Campus Print Backpack in brown bow', 1400, 1400, false, 3),
	(274, 72, '/products/campus-print-backpack-5.webp', 'Cherry', 'Campus Print Backpack in cherry', 750, 1000, false, 4),
	(275, 72, '/products/campus-print-backpack-6.webp', 'Strawberry', 'Campus Print Backpack in strawberry', 750, 1000, false, 5),
	(276, 72, '/products/campus-print-backpack-7.webp', 'Rosebud', 'Campus Print Backpack in rosebud', 750, 1000, false, 6),
	(277, 72, '/products/campus-print-backpack-8.webp', 'Bluebell', 'Campus Print Backpack in bluebell', 800, 800, false, 7),
	(278, 72, '/products/campus-print-backpack-9.webp', 'Pink floral', 'Campus Print Backpack in pink floral', 750, 769, false, 8),
	(279, 72, '/products/campus-print-backpack-10.webp', 'Tulip', 'Campus Print Backpack in tulip', 750, 1000, false, 9),
	(280, 72, '/products/campus-print-backpack-11.webp', 'Blush sprig', 'Campus Print Backpack in blush sprig', 750, 769, false, 10),
	(281, 72, '/products/campus-print-backpack-12.webp', 'Olive sprig', 'Campus Print Backpack in olive sprig', 750, 769, false, 11),
	(282, 72, '/products/campus-print-backpack-13.webp', 'Navy sprig', 'Campus Print Backpack in navy sprig', 750, 769, false, 12),
	(283, 73, '/products/ink-cloud-backpack-1.webp', 'Pink', 'Ink Cloud Backpack in pink', 800, 800, false, 0),
	(284, 73, '/products/ink-cloud-backpack-2.webp', 'Pink', 'Ink Cloud Backpack in pink', 800, 800, false, 1),
	(285, 73, '/products/ink-cloud-backpack-3.webp', 'Pink', 'Ink Cloud Backpack in pink', 750, 750, false, 2),
	(286, 73, '/products/ink-cloud-backpack-4.webp', 'Blue', 'Ink Cloud Backpack in blue', 800, 800, false, 3),
	(287, 73, '/products/ink-cloud-backpack-5.webp', 'Blue', 'Ink Cloud Backpack in blue', 800, 800, false, 4),
	(288, 73, '/products/ink-cloud-backpack-6.webp', 'Black', 'Ink Cloud Backpack in black', 800, 800, false, 5),
	(289, 73, '/products/ink-cloud-backpack-7.webp', 'Black', 'Ink Cloud Backpack in black', 800, 800, false, 6),
	(290, 73, '/products/ink-cloud-backpack-8.webp', 'Olive', 'Ink Cloud Backpack in olive', 800, 800, false, 7),
	(291, 73, '/products/ink-cloud-backpack-9.webp', 'Olive', 'Ink Cloud Backpack in olive', 800, 800, false, 8),
	(292, 73, '/products/ink-cloud-backpack-10.webp', 'Yellow', 'Ink Cloud Backpack in yellow', 800, 800, false, 9),
	(293, 73, '/products/ink-cloud-backpack-11.webp', 'Yellow', 'Ink Cloud Backpack in yellow', 800, 800, false, 10);
INSERT INTO public.settings VALUES
	('store', '{"name": "Ameera Luxe", "email": "", "hours": "", "phone": "01999893812", "address": "43/4 Dholpur, Golapbag, Dhaka, Bangladesh", "tagline": "Elegance Beyond Ordinary.", "facebook": "https://www.facebook.com/Ameeraluxe/", "whatsapp": "01999893812", "instagram": "ameeraluxe26", "announcement": "Cash on delivery across Bangladesh"}', '2026-12-23 06:59:18.828658+00'),
	('delivery', '{"confirmed": true, "free_over": null, "inside_eta": "", "outside_eta": "", "inside_dhaka": 0, "outside_dhaka": 0}', '2026-12-23 06:59:18.828658+00'),
	('payments', '{"cod": true, "bkash_number": "", "nagad_number": ""}', '2026-12-23 06:59:18.828658+00'),
	('tracking', '{"ga4": "", "google_ads": "", "meta_pixel": "", "search_console": "", "google_ads_label": ""}', '2026-12-23 06:59:18.828658+00'),
	('checklist', '{"rights": false, "policies": false}', '2026-12-23 06:59:18.828658+00');
SELECT pg_catalog.setval('public.banners_id_seq', 3, true);
SELECT pg_catalog.setval('public.categories_id_seq', 6, true);
SELECT pg_catalog.setval('public.coupons_id_seq', 1, false);
SELECT pg_catalog.setval('public.offers_id_seq', 1, false);
SELECT pg_catalog.setval('public.order_events_id_seq', 1, false);
SELECT pg_catalog.setval('public.order_items_id_seq', 1, false);
SELECT pg_catalog.setval('public.orders_id_seq', 1, false);
SELECT pg_catalog.setval('public.payments_id_seq', 1, false);
SELECT pg_catalog.setval('public.product_images_id_seq', 293, true);
SELECT pg_catalog.setval('public.products_id_seq', 73, true);
SELECT pg_catalog.setval('public.reviews_id_seq', 1, false);
SELECT pg_catalog.setval('public.users_id_seq', 1, false);
SELECT pg_catalog.setval('public.variants_id_seq', 384, true);
commit;
