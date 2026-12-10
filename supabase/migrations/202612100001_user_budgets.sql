begin;

create table if not exists public.user_budgets (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kategori text not null,
  amount bigint not null check (amount > 0),
  alert_threshold integer not null default 80 check (alert_threshold between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kategori)
);

create index if not exists user_budgets_user_id_idx
  on public.user_budgets(user_id);

alter table public.user_budgets enable row level security;

drop policy if exists "Users can read own budgets" on public.user_budgets;
drop policy if exists "Users can create own budgets" on public.user_budgets;
drop policy if exists "Users can update own budgets" on public.user_budgets;
drop policy if exists "Users can delete own budgets" on public.user_budgets;

create policy "Users can read own budgets"
on public.user_budgets for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create own budgets"
on public.user_budgets for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update own budgets"
on public.user_budgets for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete own budgets"
on public.user_budgets for delete
to authenticated
using ((select auth.uid()) = user_id);

commit;
