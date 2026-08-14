-- =====================================================================
-- GM / G2X — Migration 0012: enable Realtime for notifications
-- Lets the browser receive new notifications instantly (live red dot +
-- sound + desktop/phone popup) by adding the table to Supabase's realtime
-- publication. RLS still applies, so each user only receives their own rows.
-- Run in Supabase SQL Editor AFTER 0011.
-- =====================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
