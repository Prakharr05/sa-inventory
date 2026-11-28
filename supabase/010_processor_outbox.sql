-- 010: inbox for the WhatsApp processor. The processor sends a run's CSV files here (its "Send to website"
-- button); an admin opens Bulk add, clicks Load, checks the grid and imports as usual.
-- Run once in the Supabase SQL editor, after 009.
--
-- The processor signs in as an ordinary STAFF account made for it (Authentication → Add user; leave it staff).
-- Staff may only drop files in here: they can't read the inbox, and staff rules still apply everywhere else.

create table processor_outbox (
  id uuid primary key default gen_random_uuid(),
  run_id text not null,                                   -- the processor's run folder, e.g. 20261127-143020
  label text not null check (label in ('listings', 'needs_info', 'requirements')),
  kind text not null check (kind in ('properties', 'leads')),
  file_name text not null,
  rows jsonb not null check (jsonb_typeof(rows) = 'array'),   -- the CSV as it is: [header, row, row, …], all text
  row_count int not null check (row_count between 1 and 5000),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  imported_at timestamptz,
  dismissed_at timestamptz,
  unique (run_id, label),                                 -- pressing Send twice doesn't send twice
  check ((label = 'requirements') = (kind = 'leads'))
);
create index processor_outbox_open_idx on processor_outbox (kind, created_at desc)
  where imported_at is null and dismissed_at is null;

alter table processor_outbox enable row level security;
create policy o_insert on processor_outbox for insert to authenticated with check (created_by = auth.uid());
create policy o_select on processor_outbox for select to authenticated using (is_admin());
create policy o_update on processor_outbox for update to authenticated using (is_admin()) with check (is_admin());
create policy o_delete on processor_outbox for delete to authenticated using (is_admin());
revoke all on processor_outbox from anon;
