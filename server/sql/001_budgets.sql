-- SmartSpend AI: budgets table
-- Run in the Supabase SQL editor BEFORE 002_rls_policies.sql (or re-run 002
-- afterwards) so the budgets table also gets its RLS policy.

create table if not exists public.budgets (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  category    text not null,
  limit_amount numeric(12, 2) not null check (limit_amount > 0),
  period      text not null default 'monthly' check (period in ('monthly')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, category, period)
);

create index if not exists budgets_user_id_idx on public.budgets (user_id);

-- Speeds up "spent this month per category" for budgets and reports.
create index if not exists transactions_user_date_idx
  on public.transactions (user_id, transaction_date);
