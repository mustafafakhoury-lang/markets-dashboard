-- My Qimto, phase 2: accounts and private records on Supabase (PostgreSQL with row-level security).
-- Not connected yet. Nothing in the site reads this file. Apply it to a new Supabase project with the SQL editor or
-- `supabase db push`, then run supabase/isolation-test.sql before any real person signs in.
--
-- Rules this schema enforces:
--   * every row belongs to one user (user_id = auth.uid()), and row-level security is on for every table,
--     so a signed-in person can read and change only their own rows and an anonymous visitor none;
--   * balances and holdings are never stored: they are worked out from the records (js/my-model.js), as in the demo;
--   * money is numeric(18,2) in US dollars, with the amount and currency as typed kept beside it;
--   * deleting the account (auth.users) deletes every record through ON DELETE CASCADE.
-- Only the public anon key belongs in the page; the service-role key never leaves the Supabase dashboard.

create table public.profiles (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 40),
  currency    text not null default 'USD' check (currency in ('USD', 'LBP', 'EUR')),
  payday      smallint not null default 25 check (payday between 1 and 31),
  plan_save   numeric(18,2) not null default 0 check (plan_save >= 0),
  plan_invest numeric(18,2) not null default 0 check (plan_invest >= 0),
  plan_reserve numeric(18,2) not null default 0 check (plan_reserve >= 0),
  layout      jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.accounts (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name      text not null check (char_length(name) between 1 and 60),
  type      text not null check (type in ('checking', 'savings', 'brokerage', 'cash', 'credit', 'loan')),
  opening   numeric(18,2) not null default 0,
  opened_on date not null default current_date,
  archived  boolean not null default false,
  created_at timestamptz not null default now()
);

-- Holdings that are not market instruments: physical metal (valued from the spot price) or your own estimate
create table public.assets (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name    text not null check (char_length(name) between 1 and 80),
  metal   text check (metal in ('gold', 'silver')),
  form    text check (form in ('coin', 'bar', 'jewellery')),
  grams   numeric(12,4) check (grams > 0),
  purity  numeric(5,4) check (purity > 0 and purity <= 1),
  cls     text check (cls in ('realestate', 'other')),
  value   numeric(18,2) check (value >= 0),          -- your own estimate, for items with no price
  check ((metal is not null and grams is not null and purity is not null) or (metal is null and value is not null))
);

create table public.transactions (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type      text not null check (type in ('income', 'expense', 'transfer', 'buy', 'sell')),
  date      date not null check (date <= current_date + 1),
  amount    numeric(18,2) not null check (amount > 0),  -- US dollars
  orig_amount numeric(18,2), orig_currency text check (orig_currency in ('USD', 'LBP', 'EUR')), orig_rate numeric(18,6),
  account_id uuid not null references public.accounts (id) on delete cascade,
  to_account_id uuid references public.accounts (id) on delete cascade,
  category  text,
  payee     text check (char_length(payee) <= 80),
  note      text check (char_length(note) <= 200),
  instrument text,                                      -- a market symbol such as OANDA:XAUUSD
  asset_id  uuid references public.assets (id) on delete restrict,
  qty       numeric(24,10) check (qty > 0),
  price     numeric(18,6),
  recurring_id uuid,
  created_at timestamptz not null default now(),
  check (type <> 'transfer' or (to_account_id is not null and to_account_id <> account_id)),
  check (type not in ('buy', 'sell') or (qty is not null and (instrument is not null or asset_id is not null)))
);
create index on public.transactions (user_id, date desc);

create table public.recurring (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name    text not null, kind text not null check (kind in ('bill', 'subscription', 'income', 'transfer')),
  amount  numeric(18,2) not null check (amount > 0), day smallint not null check (day between 1 and 31),
  category text, account_id uuid not null references public.accounts (id) on delete cascade, to_account_id uuid references public.accounts (id) on delete cascade
);

create table public.budgets (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null, amount numeric(18,2) not null check (amount >= 0),
  primary key (user_id, category)
);

create table public.goals (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name    text not null check (char_length(name) between 1 and 60),
  target  numeric(18,2) not null check (target > 0), saved numeric(18,2) not null default 0 check (saved >= 0),
  monthly numeric(18,2) not null default 0 check (monthly >= 0), target_date date,
  account_id uuid references public.accounts (id) on delete set null, icon text
);

create table public.watchlist (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  instrument text not null, added_at timestamptz not null default now(),
  primary key (user_id, instrument)
);

create table public.alerts (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  instrument text not null, direction text not null check (direction in ('above', 'below')),
  price   numeric(18,6) not null check (price > 0), active boolean not null default true
);

-- A row that points at another row must point at one of the same person's rows
create function public.owns_account(a uuid) returns boolean language sql stable security invoker as
  $$ select a is null or exists (select 1 from public.accounts where id = a and user_id = auth.uid()) $$;
create function public.owns_asset(a uuid) returns boolean language sql stable security invoker as
  $$ select a is null or exists (select 1 from public.assets where id = a and user_id = auth.uid()) $$;

-- Row-level security: on for every table, one policy per table for the owner, nothing for anyone else
do $$
declare t text;
begin
  foreach t in array array['profiles', 'accounts', 'assets', 'transactions', 'recurring', 'budgets', 'goals', 'watchlist', 'alerts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create policy own on public.profiles     for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.accounts     for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.assets       for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.budgets      for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.watchlist    for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.alerts       for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.transactions for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_account(account_id) and public.owns_account(to_account_id) and public.owns_asset(asset_id));
create policy own on public.recurring    for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_account(account_id) and public.owns_account(to_account_id));
create policy own on public.goals        for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_account(account_id));

-- A profile for each new sign-in
create function public.new_profile() returns trigger language plpgsql security definer set search_path = '' as
  $$ begin insert into public.profiles (user_id) values (new.id); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.new_profile();
