-- Visitor counts for the owner's dashboard. Run once on the live database:
-- Supabase > SQL Editor > New query > paste this file > Run. Safe to run again (it keeps the data).
-- setup.sql includes the same, for a fresh database.
--
-- Anonymous by design: a random id from the shopper's phone, the page, the product and where they came from.
-- Shoppers can only add events through track(); only the owner can read them, as totals, through site_stats().

create table if not exists public.site_events (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  visitor    text not null check (char_length(visitor) between 8 and 40),
  kind       text not null check (kind in ('visit', 'product', 'cart')),
  path       text check (char_length(path) <= 200),
  product_id text check (char_length(product_id) <= 60),
  source     text check (char_length(source) <= 20)
);
create index if not exists site_events_at_idx on public.site_events (at);
alter table public.site_events enable row level security;
drop policy if exists events_owner_read on public.site_events;
create policy events_owner_read on public.site_events for select using (public.is_admin());
-- No insert, update or delete policy: shoppers can only add events through track() below.

create or replace function public.track(p_visitor text, p_kind text, p_path text default null, p_product_id text default null, p_source text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('visit', 'product', 'cart') or coalesce(char_length(p_visitor), 0) not between 8 and 40 then return; end if;
  insert into site_events (visitor, kind, path, product_id, source)
  values (p_visitor, p_kind, left(p_path, 200), left(p_product_id, 60), left(p_source, 20));
end $$;

-- Totals for the last p_days days (Nairobi time): visitors and page views per day, the most viewed
-- products with how often each went into a cart, and where visitors came from.
create or replace function public.site_stats(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  n integer := greatest(1, least(coalesce(p_days, 30), 365));
  since timestamptz := ((now() at time zone 'Africa/Nairobi')::date - (n - 1)) at time zone 'Africa/Nairobi';
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  return jsonb_build_object(
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'visitors', v, 'views', c) order by d), '[]'::jsonb) from (
      select (at at time zone 'Africa/Nairobi')::date as d, count(distinct visitor) as v, count(*) as c
      from site_events where kind = 'visit' and at >= since group by 1) x),
    'visitors', (select count(distinct visitor) from site_events where kind = 'visit' and at >= since),
    'views', (select count(*) from site_events where kind = 'visit' and at >= since),
    'products', (select coalesce(jsonb_agg(jsonb_build_object('product_id', product_id, 'views', v, 'carts', c) order by v desc), '[]'::jsonb) from (
      select product_id, count(*) filter (where kind = 'product') as v, count(*) filter (where kind = 'cart') as c
      from site_events where product_id is not null and at >= since group by product_id
      order by 2 desc limit 8) y),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', s, 'visitors', v) order by v desc), '[]'::jsonb) from (
      select coalesce(source, 'direct') as s, count(distinct visitor) as v
      from site_events where kind = 'visit' and at >= since group by 1) z)
  );
end $$;

grant execute on function public.track(text, text, text, text, text) to anon, authenticated;
grant execute on function public.site_stats(integer) to authenticated;
