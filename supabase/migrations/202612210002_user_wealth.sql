begin;

create table if not exists public.user_wealth_accounts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('savings', 'investment')),
  capital bigint not null default 0 check (capital >= 0),
  total_deposited bigint not null default 0 check (total_deposited >= 0),
  total_withdrawn bigint not null default 0 check (total_withdrawn >= 0),
  realized_pnl bigint not null default 0,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_wealth_accounts_user_id_idx
  on public.user_wealth_accounts(user_id, created_at desc);

create table if not exists public.user_wealth_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id bigint not null references public.user_wealth_accounts(id) on delete cascade,
  account_name text not null,
  action text not null check (action in ('deposit', 'withdraw')),
  capital_amount bigint not null check (capital_amount > 0),
  received_amount bigint not null check (received_amount >= 0),
  profit_loss bigint not null default 0,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists user_wealth_history_user_id_idx
  on public.user_wealth_history(user_id, created_at desc);

alter table public.user_wealth_accounts enable row level security;
alter table public.user_wealth_history enable row level security;

drop policy if exists "Users can read own wealth accounts" on public.user_wealth_accounts;
drop policy if exists "Users can create own wealth accounts" on public.user_wealth_accounts;
drop policy if exists "Users can update own wealth accounts" on public.user_wealth_accounts;
drop policy if exists "Users can delete own wealth accounts" on public.user_wealth_accounts;

create policy "Users can read own wealth accounts"
on public.user_wealth_accounts for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create own wealth accounts"
on public.user_wealth_accounts for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update own wealth accounts"
on public.user_wealth_accounts for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete own wealth accounts"
on public.user_wealth_accounts for delete
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can read own wealth history" on public.user_wealth_history;
drop policy if exists "Users can create own wealth history" on public.user_wealth_history;
drop policy if exists "Users can delete own wealth history" on public.user_wealth_history;

create policy "Users can read own wealth history"
on public.user_wealth_history for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create own wealth history"
on public.user_wealth_history for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can delete own wealth history"
on public.user_wealth_history for delete
to authenticated
using ((select auth.uid()) = user_id);

commit;
