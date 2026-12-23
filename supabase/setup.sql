-- Liana Collections: database setup for Supabase.
-- Run once: Supabase dashboard > SQL Editor > New query > paste this whole file > Run.
-- WARNING: running it again starts from a clean slate. It drops and recreates its own tables,
-- which DELETES every product, order, sale and chat. Only re-run it before the shop has real data.
--
-- Rules it is built around:
--   1. The buying price never reaches the storefront. It lives in product_costs, owner only.
--   2. Every sale keeps the buying price it was made at, so editing a price never rewrites past profit.
--   3. The browser never decides prices or totals. place_order() reads the real prices and the agreed delivery fee.
--   3b. Orders are confirmed and paid on WhatsApp or in the website chat for now. Only the owner marks an order paid.
--   4. Customers never read the orders or chats tables. They use functions that check a private token.

-- ---------------------------------------------------------------- clean slate (this project only)
drop table if exists public.expenses cascade;
drop table if exists public.site_events cascade;
drop table if exists public.push_subscriptions cascade;
drop table if exists public.banner_slides cascade;
drop table if exists public.kits cascade;
drop table if exists public.chat_messages cascade;
drop table if exists public.delivery_chats cascade;
drop table if exists public.order_items cascade;
drop table if exists public.orders cascade;
drop table if exists public.sales cascade;
drop table if exists public.product_costs cascade;
drop table if exists public.products cascade;
drop table if exists public.admins cascade;
drop sequence if exists public.order_number_seq;
-- Older shapes of functions whose arguments changed, so they don't linger next to the new ones.
drop function if exists public.place_order(jsonb, text, text, text, text, text, uuid);
drop function if exists public.start_chat(text, text);
drop function if exists public.record_sale(text, integer, integer, text);
drop function if exists public.record_sale(text, integer, integer, text, text);

-- ---------------------------------------------------------------- owner
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- products
create table public.products (
  id          text primary key default gen_random_uuid()::text,
  slug        text unique not null,
  name        text not null,
  category    text not null check (category in ('accessories', 'electronics', 'health-home')),
  description text not null default '',
  specs       jsonb not null default '[]',
  price       integer not null check (price >= 0),
  was_price   integer,
  stock       integer not null default 0 check (stock >= 0),
  badge       text check (badge in ('Bestseller', 'New', 'Clearance')),
  images      text[] not null default '{}',
  rank        integer not null default 100,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.product_costs (
  product_id text primary key references public.products (id) on delete cascade,
  cost       integer not null default 0 check (cost >= 0)
);

-- ---------------------------------------------------------------- sales log
create table public.sales (
  id         text primary key default gen_random_uuid()::text,
  at         timestamptz not null default now(),
  product_id text references public.products (id) on delete set null,
  name       text not null,
  qty        integer not null check (qty > 0),
  price      integer not null check (price >= 0),
  cost       integer not null check (cost >= 0),
  channel    text not null check (channel in ('shop', 'website', 'whatsapp')),
  order_id   text
);
create index sales_at_idx on public.sales (at);

-- ---------------------------------------------------------------- orders
create sequence public.order_number_seq start 1001;

create table public.orders (
  id             text primary key default gen_random_uuid()::text,
  number         text unique not null default ('LC-' || nextval('public.order_number_seq')),
  public_token   uuid not null default gen_random_uuid(),
  at             timestamptz not null default now(),
  customer_name  text not null,
  customer_phone text not null default '',
  fulfilment     text not null check (fulfilment in ('delivery', 'pickup')),
  area           text,
  fee            integer not null default 0,
  fee_label      text not null default '',
  subtotal       integer not null,
  total          integer not null,
  channel        text not null check (channel in ('website', 'whatsapp')),
  status         text not null default 'pending' check (status in ('pending', 'paid', 'fulfilled', 'cancelled')),
  payment_ref    text,
  sales_recorded boolean not null default false
);

create table public.order_items (
  id         text primary key default gen_random_uuid()::text,
  order_id   text not null references public.orders (id) on delete cascade,
  product_id text references public.products (id) on delete set null,
  name       text not null,
  qty        integer not null check (qty > 0),
  price      integer not null, -- as charged: items in a kit carry their share of the kit price
  kit        text              -- name of the kit the line was bought in
);

-- ---------------------------------------------------------------- kits: a few products sold together for less
create table public.kits (
  id          text primary key default gen_random_uuid()::text,
  slug        text unique not null,
  name        text not null,
  blurb       text not null default '',
  product_ids text[] not null check (cardinality(product_ids) >= 2),
  price       integer not null check (price > 0),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- home banner: the slides she chooses, in order
create table public.banner_slides (
  id         text primary key default gen_random_uuid()::text,
  position   integer not null default 0,
  kind       text not null check (kind in ('new', 'offer', 'clearance', 'category', 'product')),
  product_id text references public.products (id) on delete cascade,
  category   text check (category in ('accessories', 'electronics', 'health-home')),
  title      text check (char_length(title) <= 28),
  active     boolean not null default true
);
create index banner_slides_position_idx on public.banner_slides (position);
insert into public.banner_slides (id, position, kind, category) values
  ('b-new', 1, 'new', null), ('b-offer', 2, 'offer', null), ('b-clearance', 3, 'clearance', null),
  ('b-electronics', 4, 'category', 'electronics'), ('b-health', 5, 'category', 'health-home');

-- ---------------------------------------------------------------- website chats (for customers not on WhatsApp)
-- The table keeps its first name. area and transport are only filled in when a chat is about delivery.
create table public.delivery_chats (
  id               text primary key default gen_random_uuid()::text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  name             text,
  area             text not null default '',
  transport        text not null default '',
  agreed_fee       integer,
  agreed_transport text,
  unread_owner     integer not null default 0,
  unread_customer  integer not null default 0,
  customer_token   uuid not null default gen_random_uuid()
);

create table public.chat_messages (
  id        text primary key default gen_random_uuid()::text,
  chat_id   text not null references public.delivery_chats (id) on delete cascade,
  at        timestamptz not null default now(),
  sender    text not null check (sender in ('customer', 'owner')),
  kind      text not null default 'text' check (kind in ('text', 'proposal')),
  body      text not null default '',
  amount    integer,
  transport text,
  status    text check (status in ('open', 'accepted', 'countered'))
);
create index chat_messages_chat_idx on public.chat_messages (chat_id, at);

-- ---------------------------------------------------------------- row level security
alter table public.admins         enable row level security;
alter table public.products       enable row level security;
alter table public.product_costs  enable row level security;
alter table public.sales          enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;
alter table public.delivery_chats enable row level security;
alter table public.chat_messages  enable row level security;
alter table public.kits           enable row level security;
alter table public.banner_slides  enable row level security;

create policy products_read  on public.products for select using (active or public.is_admin());
create policy products_write on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy kits_read      on public.kits for select using (active or public.is_admin());
create policy kits_write     on public.kits for all using (public.is_admin()) with check (public.is_admin());
create policy banner_read    on public.banner_slides for select using (active or public.is_admin());
create policy banner_write   on public.banner_slides for all using (public.is_admin()) with check (public.is_admin());

-- No public policy on these: anyone who is not the owner simply sees nothing.
create policy admins_self       on public.admins         for select using (user_id = auth.uid());
create policy costs_owner       on public.product_costs  for all using (public.is_admin()) with check (public.is_admin());
create policy sales_owner       on public.sales          for all using (public.is_admin()) with check (public.is_admin());
create policy orders_owner      on public.orders         for all using (public.is_admin()) with check (public.is_admin());
create policy order_items_owner on public.order_items    for all using (public.is_admin()) with check (public.is_admin());
create policy chats_owner       on public.delivery_chats for all using (public.is_admin()) with check (public.is_admin());
create policy messages_owner    on public.chat_messages  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- helpers used by the functions below
create or replace function public._apply_order_sales(p_order_id text) returns void
language plpgsql security definer set search_path = public as $$
declare it record;
begin
  if (select sales_recorded from orders where id = p_order_id) then return; end if;
  for it in select oi.*, coalesce(pc.cost, 0) as cost from order_items oi
            left join product_costs pc on pc.product_id = oi.product_id where oi.order_id = p_order_id loop
    insert into sales (product_id, name, qty, price, cost, channel, order_id)
    select it.product_id, it.name, it.qty, it.price, it.cost, o.channel, o.id from orders o where o.id = p_order_id;
    update products set stock = greatest(0, stock - it.qty) where id = it.product_id;
  end loop;
  update orders set sales_recorded = true where id = p_order_id;
end $$;

create or replace function public._reverse_order_sales(p_order_id text) returns void
language plpgsql security definer set search_path = public as $$
declare it record;
begin
  if not (select sales_recorded from orders where id = p_order_id) then return; end if;
  for it in select * from order_items where order_id = p_order_id loop
    update products set stock = stock + it.qty where id = it.product_id;
  end loop;
  delete from sales where order_id = p_order_id;
  update orders set sales_recorded = false where id = p_order_id;
end $$;
revoke all on function public._apply_order_sales(text) from public, anon, authenticated;
revoke all on function public._reverse_order_sales(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- customer: place and view an order
-- Prices, kit savings and the agreed delivery fee are all worked out here from the tables, never taken from the browser.
-- Kit pricing matches src/lib/kits.ts: each complete set of a kit's items in the cart is charged at the kit price,
-- each item carrying its share, so sales and profit stay per product.
create or replace function public.place_order(
  p_items jsonb,            -- [{"product_id": "p2", "qty": 1}, ...]
  p_name text,
  p_phone text,
  p_fulfilment text,        -- 'delivery' or 'pickup'
  p_channel text,           -- 'website' or 'whatsapp'
  p_chat_id text default null,
  p_chat_token uuid default null,
  p_area text default null  -- where to deliver, as typed at checkout; the fee is agreed on WhatsApp or in the chat
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  line jsonb; prod products%rowtype; q integer; k kits%rowtype; pid text; n integer;
  left_q jsonb := '{}'; priced jsonb := '[]'; sets integer; v_full integer; given integer; share integer; i integer;
  v_subtotal integer := 0; v_fee integer := 0; v_label text := 'to be quoted'; v_area text := nullif(trim(p_area), '');
  chat delivery_chats%rowtype; v_order orders%rowtype;
begin
  if coalesce(trim(p_name), '') = '' then raise exception 'Please add your name.'; end if;
  if p_fulfilment not in ('delivery', 'pickup') or p_channel not in ('website', 'whatsapp') then raise exception 'Invalid order.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your cart is empty.'; end if;

  for line in select * from jsonb_array_elements(p_items) loop
    q := (line->>'qty')::integer;
    select * into prod from products where id = line->>'product_id' and active;
    if not found then raise exception 'An item in your cart is no longer available.'; end if;
    if q is null or q < 1 then raise exception 'Invalid quantity.'; end if;
    if q > prod.stock then raise exception 'Only % of % left in stock.', prod.stock, prod.name; end if;
    left_q := jsonb_set(left_q, array[prod.id], to_jsonb(coalesce((left_q->>prod.id)::integer, 0) + q));
  end loop;

  -- Complete kits first, at the kit price.
  for k in select * from kits where active order by created_at loop
    sets := null;
    foreach pid in array k.product_ids loop
      n := coalesce((left_q->>pid)::integer, 0);
      sets := least(coalesce(sets, n), n);
    end loop;
    continue when sets is null or sets < 1;
    select sum(price) into v_full from products where id = any(k.product_ids);
    continue when k.price >= v_full;
    given := 0; i := 0;
    foreach pid in array k.product_ids loop
      i := i + 1;
      select * into prod from products where id = pid;
      share := case when i = cardinality(k.product_ids) then k.price - given else round(prod.price::numeric * k.price / v_full)::integer end;
      given := given + share;
      priced := priced || jsonb_build_array(jsonb_build_object('product_id', pid, 'name', prod.name, 'qty', sets, 'price', share, 'kit', k.name));
      left_q := jsonb_set(left_q, array[pid], to_jsonb((left_q->>pid)::integer - sets));
    end loop;
  end loop;
  -- Everything else at its normal price.
  for pid, n in select key, value::integer from jsonb_each_text(left_q) loop
    continue when n < 1;
    select * into prod from products where id = pid;
    priced := priced || jsonb_build_array(jsonb_build_object('product_id', pid, 'name', prod.name, 'qty', n, 'price', prod.price));
  end loop;
  select coalesce(sum((x->>'qty')::integer * (x->>'price')::integer), 0) into v_subtotal from jsonb_array_elements(priced) x;

  if p_fulfilment = 'pickup' then
    v_label := 'Pickup';
  elsif p_chat_id is not null then
    select * into chat from delivery_chats where id = p_chat_id and customer_token = p_chat_token;
    if found and chat.agreed_fee is not null then
      v_fee := chat.agreed_fee; v_label := chat.agreed_transport; v_area := coalesce(nullif(chat.area, ''), v_area);
    end if;
  end if;

  insert into orders (customer_name, customer_phone, fulfilment, area, fee, fee_label, subtotal, total, channel)
  values (trim(p_name), coalesce(trim(p_phone), ''), p_fulfilment, v_area, v_fee, v_label, v_subtotal, v_subtotal + v_fee, p_channel)
  returning * into v_order;

  insert into order_items (order_id, product_id, name, qty, price, kit)
  select v_order.id, x->>'product_id', x->>'name', (x->>'qty')::integer, (x->>'price')::integer, x->>'kit'
  from jsonb_array_elements(priced) x;

  return jsonb_build_object('id', v_order.id, 'number', v_order.number, 'token', v_order.public_token, 'total', v_order.total);
end $$;

create or replace function public.get_order(p_id text, p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', o.id, 'number', o.number, 'at', o.at, 'status', o.status, 'channel', o.channel,
    'fulfilment', o.fulfilment, 'area', o.area, 'fee', o.fee, 'fee_label', o.fee_label,
    'subtotal', o.subtotal, 'total', o.total, 'payment_ref', o.payment_ref,
    'customer_name', o.customer_name, 'customer_phone', o.customer_phone,
    'items', coalesce((select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'name', i.name, 'qty', i.qty, 'price', i.price, 'kit', i.kit))
                       from order_items i where i.order_id = o.id), '[]'::jsonb))
  from orders o where o.id = p_id and o.public_token = p_token;
$$;

-- The customer paid by Paybill and hands over the M-Pesa code; the owner matches it in the bank statement.
create or replace function public.submit_payment(p_id text, p_token uuid, p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if c !~ '^[A-Z0-9]{10}$' then raise exception 'That doesn''t look like an M-Pesa code.'; end if;
  update orders set payment_ref = c where id = p_id and public_token = p_token and status = 'pending';
  if not found then raise exception 'Order not found.'; end if;
end $$;

-- ---------------------------------------------------------------- customer: website chat
-- Starts with the customer's first message: a question, or the order text sent from checkout.
create or replace function public.start_chat(p_name text, p_text text, p_area text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c delivery_chats%rowtype;
begin
  if coalesce(trim(p_text), '') = '' then raise exception 'Please write a message.'; end if;
  insert into delivery_chats (name, area, unread_owner)
  values (nullif(trim(p_name), ''), coalesce(trim(p_area), ''), 1) returning * into c;
  insert into chat_messages (chat_id, sender, body) values (c.id, 'customer', left(trim(p_text), 2000));
  return jsonb_build_object('id', c.id, 'token', c.customer_token);
end $$;

create or replace function public.get_chat(p_id text, p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', c.id, 'created_at', c.created_at, 'updated_at', c.updated_at, 'name', c.name, 'area', c.area, 'transport', c.transport,
    'agreed_fee', c.agreed_fee, 'agreed_transport', c.agreed_transport, 'unread_customer', c.unread_customer,
    'messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.at) from chat_messages m where m.chat_id = c.id), '[]'::jsonb))
  from delivery_chats c where c.id = p_id and c.customer_token = p_token;
$$;

create or replace function public.chat_customer_message(p_id text, p_token uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from delivery_chats where id = p_id and customer_token = p_token) then raise exception 'Chat not found.'; end if;
  if coalesce(trim(p_text), '') = '' then return; end if;
  insert into chat_messages (chat_id, sender, body) values (p_id, 'customer', left(trim(p_text), 1000));
  update delivery_chats set updated_at = now(), unread_owner = unread_owner + 1 where id = p_id;
end $$;

create or replace function public.chat_respond(p_id text, p_token uuid, p_message_id text, p_action text, p_amount integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare m chat_messages%rowtype; c delivery_chats%rowtype;
begin
  select * into c from delivery_chats where id = p_id and customer_token = p_token;
  if not found then raise exception 'Chat not found.'; end if;
  select * into m from chat_messages where id = p_message_id and chat_id = p_id and kind = 'proposal' and status = 'open';
  if not found then raise exception 'That quote is no longer open.'; end if;
  if p_action = 'accept' then
    update chat_messages set status = 'accepted' where id = m.id;
    update delivery_chats set agreed_fee = m.amount, agreed_transport = m.transport, updated_at = now(), unread_owner = unread_owner + 1 where id = p_id;
    insert into chat_messages (chat_id, sender, body) values (p_id, 'customer', format('That works for me: KSh %s via %s.', to_char(m.amount, 'FM999,999'), m.transport));
  elsif p_action = 'counter' and p_amount > 0 then
    update chat_messages set status = 'countered' where id = m.id;
    update delivery_chats set updated_at = now(), unread_owner = unread_owner + 1 where id = p_id;
    insert into chat_messages (chat_id, sender, body) values (p_id, 'customer', format('Could you do KSh %s instead?', to_char(p_amount, 'FM999,999')));
  else
    raise exception 'Invalid response.';
  end if;
end $$;

create or replace function public.chat_mark_read(p_id text, p_token uuid) returns void
language sql security definer set search_path = public as $$
  update delivery_chats set unread_customer = 0 where id = p_id and customer_token = p_token;
$$;

-- ---------------------------------------------------------------- owner: actions that touch several tables
create or replace function public.set_order_status(p_id text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  if p_status not in ('pending', 'paid', 'fulfilled', 'cancelled') then raise exception 'Invalid status.'; end if;
  update orders set status = p_status where id = p_id;
  if p_status in ('paid', 'fulfilled') then perform public._apply_order_sales(p_id);
  else perform public._reverse_order_sales(p_id); end if;
end $$;

-- p_id lets the owner's screen use the same id for the sale it shows, so Undo works straight away.
-- p_at logs a sale on an earlier day (one she forgot yesterday); never in the future, at most a year back.
create or replace function public.record_sale(
  p_product_id text, p_qty integer, p_price integer, p_channel text default 'shop', p_id text default null,
  p_at timestamptz default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare prod products%rowtype; v_cost integer; s sales%rowtype; v_at timestamptz := coalesce(p_at, now());
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  if v_at > now() + interval '5 minutes' then raise exception 'A sale can''t be in the future.'; end if;
  if v_at < now() - interval '366 days' then raise exception 'That day is too long ago.'; end if;
  select * into prod from products where id = p_product_id for update;
  if not found then raise exception 'Product not found.'; end if;
  if p_qty < 1 or p_qty > prod.stock then raise exception 'Only % in stock.', prod.stock; end if;
  if p_price < 1 then raise exception 'Enter the price.'; end if;
  if p_channel not in ('shop', 'website', 'whatsapp') then raise exception 'Invalid channel.'; end if;
  select cost into v_cost from product_costs where product_id = p_product_id;
  insert into sales (id, at, product_id, name, qty, price, cost, channel)
  values (coalesce(p_id, gen_random_uuid()::text), v_at, prod.id, prod.name, p_qty, p_price, coalesce(v_cost, 0), p_channel)
  returning * into s;
  update products set stock = stock - p_qty where id = prod.id;
  return to_jsonb(s);
end $$;

-- The Undo after a quick "Sold": the sale goes and the stock comes back. Order sales are undone by changing the order.
create or replace function public.undo_sale(p_sale_id text) returns void
language plpgsql security definer set search_path = public as $$
declare s sales%rowtype;
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  delete from sales where id = p_sale_id and order_id is null returning * into s;
  if not found then return; end if;
  update products set stock = stock + s.qty where id = s.product_id;
end $$;

create or replace function public.owner_send_quote(p_chat_id text, p_amount integer, p_transport text) returns void
language plpgsql security definer set search_path = public as $$
declare c delivery_chats%rowtype;
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  select * into c from delivery_chats where id = p_chat_id;
  if not found then raise exception 'Chat not found.'; end if;
  update chat_messages set status = 'countered' where chat_id = p_chat_id and kind = 'proposal' and status = 'open';
  insert into chat_messages (chat_id, sender, kind, body, amount, transport, status)
  values (p_chat_id, 'owner', 'proposal',
          case when p_transport = 'Pickup' then 'Pickup, no delivery fee.'
               when c.area <> '' then format('Here is our delivery quote for %s:', c.area)
               else 'Here is our delivery quote:' end,
          greatest(p_amount, 0), p_transport, 'open');
  update delivery_chats set agreed_fee = null, agreed_transport = null, updated_at = now(), unread_customer = unread_customer + 1 where id = p_chat_id;
end $$;

-- The owner's reply in a website chat; the customer sees it as unread.
create or replace function public.owner_message(p_chat_id text, p_text text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  if coalesce(trim(p_text), '') = '' then return; end if;
  insert into chat_messages (chat_id, sender, body) values (p_chat_id, 'owner', left(trim(p_text), 2000));
  update delivery_chats set updated_at = now(), unread_customer = unread_customer + 1 where id = p_chat_id;
end $$;

-- Who may call what. Owner checks happen inside each owner function as well.
grant execute on function public.place_order(jsonb, text, text, text, text, text, uuid, text) to anon, authenticated;
grant execute on function public.get_order(text, uuid) to anon, authenticated;
grant execute on function public.submit_payment(text, uuid, text) to anon, authenticated;
grant execute on function public.start_chat(text, text, text) to anon, authenticated;
grant execute on function public.get_chat(text, uuid) to anon, authenticated;
grant execute on function public.chat_customer_message(text, uuid, text) to anon, authenticated;
grant execute on function public.chat_respond(text, uuid, text, text, integer) to anon, authenticated;
grant execute on function public.chat_mark_read(text, uuid) to anon, authenticated;
grant execute on function public.set_order_status(text, text) to authenticated;
revoke all on function public.record_sale(text, integer, integer, text, text, timestamptz) from public, anon;
grant execute on function public.record_sale(text, integer, integer, text, text, timestamptz) to authenticated;
grant execute on function public.owner_message(text, text) to authenticated;
grant execute on function public.undo_sale(text) to authenticated;
grant execute on function public.owner_send_quote(text, integer, text) to authenticated;

-- ---------------------------------------------------------------- live updates for the owner screens
do $$ begin
  begin alter publication supabase_realtime add table public.orders; exception when others then null; end;
  begin alter publication supabase_realtime add table public.delivery_chats; exception when others then null; end;
  begin alter publication supabase_realtime add table public.chat_messages; exception when others then null; end;
end $$;

-- ---------------------------------------------------------------- product photos
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "product images are public" on storage.objects;
drop policy if exists "owner uploads product images" on storage.objects;
drop policy if exists "owner changes product images" on storage.objects;
drop policy if exists "owner deletes product images" on storage.objects;
create policy "product images are public" on storage.objects for select using (bucket_id = 'product-images');
create policy "owner uploads product images" on storage.objects for insert with check (bucket_id = 'product-images' and public.is_admin());
create policy "owner changes product images" on storage.objects for update using (bucket_id = 'product-images' and public.is_admin());
create policy "owner deletes product images" on storage.objects for delete using (bucket_id = 'product-images' and public.is_admin());

-- ---------------------------------------------------------------- the owner account
-- lianacollections1@gmail.com is the owner. Once that account exists with a confirmed email, it is the admin,
-- whether it was made before or after this file runs. Create it in Authentication > Users > Add user
-- (tick "Auto confirm"), then turn off "Allow new users to sign up" so nobody else can make an account.
create or replace function public._make_owner_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'lianacollections1@gmail.com' and new.email_confirmed_at is not null then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists make_owner_admin on auth.users;
create trigger make_owner_admin after insert or update of email_confirmed_at on auth.users
for each row execute function public._make_owner_admin();
insert into public.admins (user_id)
select id from auth.users where lower(email) = 'lianacollections1@gmail.com' and email_confirmed_at is not null
on conflict do nothing;

-- ---------------------------------------------------------------- phone alerts for the owner
-- Each phone where she turns alerts on is saved here. The notify-owner function sends to all of them.
create table public.push_subscriptions (
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  user_id    uuid default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create policy push_owner on public.push_subscriptions for all using (public.is_admin()) with check (public.is_admin());

-- A new order, or a customer's chat message, calls the notify-owner function.
-- It only runs once the secret is in Vault (see README, "Phone alerts"), and it can never block an order.
create extension if not exists pg_net with schema extensions;

create or replace function public._notify_owner() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_secret text;
begin
  if tg_table_name = 'chat_messages' and new.sender <> 'customer' then return new; end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notify_secret' limit 1;
  if v_secret is null then return new; end if;
  perform net.http_post(
    url := 'https://rzbpjnzyznyvfbcdceen.supabase.co/functions/v1/notify-owner',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
    body := jsonb_build_object('table', tg_table_name, 'record', to_jsonb(new))
  );
  return new;
exception when others then
  return new;
end $$;

create trigger notify_owner_order after insert on public.orders for each row execute function public._notify_owner();
create trigger notify_owner_chat after insert on public.chat_messages for each row execute function public._notify_owner();

-- ---------------------------------------------------------------- visitor counts (also supabase/updates/2026-11-10-visitors.sql)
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

-- ---------------------------------------------------------------- business costs

create table if not exists public.expenses (
  id         text primary key default gen_random_uuid()::text,
  at         date not null default current_date,         -- the day it was paid; for a cost that repeats, its first day
  amount     integer not null check (amount > 0),        -- KSh (for a daily cost, one day's)
  kind       text not null default 'other' check (kind in ('rent', 'transport', 'daily', 'bills', 'wages', 'packaging', 'other')),
  note       text,
  monthly    boolean not null default false,             -- rent and other bills: counted once every month from `at`
  daily      boolean not null default false,             -- fare, lunch: counted once every day from `at`
  until      date,                                       -- a stopped cost: the last day it counts in
  created_at timestamptz not null default now(),
  constraint expenses_one_repeat check (not (monthly and daily))
);
create index if not exists expenses_at_idx on public.expenses (at);

-- Only the owner can see or change them.
alter table public.expenses enable row level security;
drop policy if exists expenses_owner on public.expenses;
create policy expenses_owner on public.expenses for all using (public.is_admin()) with check (public.is_admin());
