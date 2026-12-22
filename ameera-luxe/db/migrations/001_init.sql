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
