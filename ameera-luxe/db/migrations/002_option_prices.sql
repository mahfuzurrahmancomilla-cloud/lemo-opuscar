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
