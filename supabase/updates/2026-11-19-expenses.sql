-- Business costs (rent, fare, food, bills, wages, packaging) so profit shows what is really left.
-- Run once in Supabase > SQL Editor. Safe to run again: it keeps any costs already recorded.

create table if not exists public.expenses (
  id         text primary key default gen_random_uuid()::text,
  at         date not null default current_date,         -- the day it was paid; for a cost that repeats, its first day
  amount     integer not null check (amount > 0),        -- KSh (for a daily cost, one day's)
  kind       text not null default 'other' check (kind in ('rent', 'transport', 'daily', 'bills', 'wages', 'packaging', 'other')),
  note       text,
  monthly    boolean not null default false,             -- rent and other bills: counted once every month from `at`
  daily      boolean not null default false,             -- fare, lunch: counted once every day from `at`
  until      date,                                       -- a stopped cost: the last day it counts in
  created_at timestamptz not null default now()
);
create index if not exists expenses_at_idx on public.expenses (at);

-- For a costs table made before daily costs existed.
alter table public.expenses add column if not exists daily boolean not null default false;
alter table public.expenses drop constraint if exists expenses_one_repeat;
alter table public.expenses add constraint expenses_one_repeat check (not (monthly and daily));

-- Only the owner can see or change them.
alter table public.expenses enable row level security;
drop policy if exists expenses_owner on public.expenses;
create policy expenses_owner on public.expenses for all using (public.is_admin()) with check (public.is_admin());
