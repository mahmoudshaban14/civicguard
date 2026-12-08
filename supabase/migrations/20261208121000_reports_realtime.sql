-- Optional: send new and changed reports to the admin dashboard at once.
--
-- The dashboard already listens for changes on public.reports (App.tsx,
-- channel 'app-reports-realtime') and otherwise reloads every 60 seconds.
-- This adds public.reports to Supabase's realtime publication if it is not
-- there yet, so a sensor report appears within a second or two.
--
-- Access: Supabase Realtime checks each subscriber's RLS read policies, so
-- people receive only the reports they can already read (admins all,
-- citizens their own). No policy or grant changes.

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reports'
     ) then
    alter publication supabase_realtime add table public.reports;
  end if;
end $$;
