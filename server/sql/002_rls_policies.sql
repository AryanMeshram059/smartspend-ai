-- SmartSpend AI: Row Level Security
-- Run in the Supabase SQL editor. Safe to re-run.
--
-- The Express server uses the service-role key, which bypasses RLS, so these
-- policies don't affect the API. They protect the database from direct
-- access with the public anon key that ships inside the client bundle.
--
-- Rule of thumb: signed-in users may READ their own rows. All writes go
-- through the server, so clients can't edit xp/level/streak themselves.

-- ── users ────────────────────────────────────────────────────────────────
alter table public.users enable row level security;

drop policy if exists "users_select_own" on public.users;
create policy "users_select_own" on public.users
  for select to authenticated
  using ((select auth.uid())::text = id::text);

-- ── tables keyed by user_id (read own only) ──────────────────────────────
do $$
declare
  t text;
begin
  foreach t in array array[
    'transactions', 'goals', 'xp_logs', 'streak_logs',
    'agent_memory', 'chat_sessions', 'budgets'
  ]
  loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
      execute format(
        'create policy %I on public.%I for select to authenticated
           using ((select auth.uid())::text = user_id::text)',
        t || '_select_own', t
      );
    end if;
  end loop;
end $$;

-- ── chat_messages (owned through chat_sessions) ──────────────────────────
alter table public.chat_messages enable row level security;

drop policy if exists "chat_messages_select_own" on public.chat_messages;
create policy "chat_messages_select_own" on public.chat_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.chat_sessions s
      where s.id = chat_messages.session_id
        and s.user_id::text = (select auth.uid())::text
    )
  );

-- ── leftover scratch table ───────────────────────────────────────────────
-- /api/test-db read this without auth. Lock it down (or drop it).
do $$
begin
  if to_regclass('public.test') is not null then
    execute 'alter table public.test enable row level security';
  end if;
end $$;

-- Check: every row below should show rowsecurity = true
-- select tablename, rowsecurity from pg_tables where schemaname = 'public';
