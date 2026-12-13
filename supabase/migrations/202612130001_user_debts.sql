begin;

create table if not exists public.user_debts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  direction text not null check (direction in ('payable', 'receivable')),
  person text not null,
  amount bigint not null check (amount > 0),
  paid_amount bigint not null default 0 check (paid_amount >= 0),
  note text not null default '',
  due_date date,
  status text not null default 'open' check (status in ('open', 'paid')),
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_debts_user_id_idx
  on public.user_debts(user_id, status, created_at desc);

alter table public.user_debts enable row level security;

drop policy if exists "Users can read own debts" on public.user_debts;
drop policy if exists "Users can create own debts" on public.user_debts;
drop policy if exists "Users can update own debts" on public.user_debts;
drop policy if exists "Users can delete own debts" on public.user_debts;

create policy "Users can read own debts"
on public.user_debts for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create own debts"
on public.user_debts for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update own debts"
on public.user_debts for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete own debts"
on public.user_debts for delete
to authenticated
using ((select auth.uid()) = user_id);

commit;
