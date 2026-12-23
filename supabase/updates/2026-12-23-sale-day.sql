-- Lets the owner log a sale on an earlier day, such as one she forgot to record yesterday.
-- Run once in Supabase > SQL Editor. Safe to run again.

-- The old shape (no day) goes, so the app's calls can only match the new one.
drop function if exists public.record_sale(text, integer, integer, text, text);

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

revoke all on function public.record_sale(text, integer, integer, text, text, timestamptz) from public, anon;
grant execute on function public.record_sale(text, integer, integer, text, text, timestamptz) to authenticated;
