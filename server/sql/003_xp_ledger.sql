-- SmartSpend AI: make XP awards idempotent
-- Run in the Supabase SQL editor. Safe to re-run.
--
-- Every award now carries a dedupe_key (e.g. "goal:42:completed",
-- "txn:17:edited:2026-12-08"). The unique index means the same action can
-- only ever pay out once, even if two requests race.
-- Until this runs, the server skips XP awards (it can't log them).

alter table public.xp_logs
  add column if not exists dedupe_key text;

alter table public.xp_logs
  add column if not exists created_at timestamptz not null default now();

create unique index if not exists xp_logs_user_dedupe_key_uidx
  on public.xp_logs (user_id, dedupe_key);

-- Daily caps count today's awards per reason.
create index if not exists xp_logs_user_reason_created_idx
  on public.xp_logs (user_id, reason, created_at);
