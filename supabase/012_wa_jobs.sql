-- 012: run the WhatsApp processor from the website. An admin pastes a chat on /whatsapp (a job); the worker on the
-- office PC picks it up, runs it, sends the CSVs to the Bulk add inbox (010) and stores the review report here.
-- Run once in the Supabase SQL editor, after 011. Then make the processor's account the worker (last line).

create table wa_jobs (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  text text not null check (length(text) between 1 and 3000000),   -- the pasted chat
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'cancelled')),
  progress jsonb not null default '{}',     -- {"done": 12, "total": 44, "items": 30}
  stats jsonb,                              -- the run's numbers: listings, needs_info, cost_inr, …
  unknown_projects jsonb,                   -- {"Bhumika": 2, …}
  report_html text,
  error text,
  worker text,
  started_at timestamptz,
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index wa_jobs_recent_idx on wa_jobs (created_at desc);
create index wa_jobs_queue_idx on wa_jobs (created_at) where status in ('queued', 'running');

-- Accounts allowed to act as the worker (the processor's staff account), and when each last checked in.
create table wa_worker_accounts (user_id uuid primary key references auth.users(id) on delete cascade);
create table wa_workers (
  name text primary key,                    -- the PC's name
  last_seen timestamptz not null default now(),
  version text
);

alter table wa_jobs enable row level security;
alter table wa_worker_accounts enable row level security;
alter table wa_workers enable row level security;
-- Admins queue, watch and cancel jobs; the worker only goes through the functions below.
create policy j_insert on wa_jobs for insert to authenticated
  with check (is_admin() and created_by = auth.uid() and status = 'queued');
create policy j_select on wa_jobs for select to authenticated using (is_admin());
create policy j_update on wa_jobs for update to authenticated using (is_admin()) with check (is_admin());
create policy j_delete on wa_jobs for delete to authenticated using (is_admin());
create policy w_select on wa_workers for select to authenticated using (is_admin());
create policy wa_select on wa_worker_accounts for select to authenticated using (is_admin());
revoke all on wa_jobs, wa_worker_accounts, wa_workers from anon;

create or replace function wa_is_worker() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from wa_worker_accounts where user_id = auth.uid());
$$;

-- The worker checks in and takes the oldest queued job, if any. A job left "running" with no news for 15 minutes
-- (the PC was switched off mid-run) goes back in the queue first. Returns no row when there's nothing to do.
create or replace function wa_claim_job(p_worker text, p_version text default null)
returns table (id uuid, text text) language plpgsql security definer set search_path = public as $$
declare j uuid;
begin
  if not wa_is_worker() then raise exception 'not a worker account'; end if;
  insert into wa_workers (name, last_seen, version) values (p_worker, now(), p_version)
    on conflict (name) do update set last_seen = now(), version = excluded.version;
  update wa_jobs set status = 'queued', worker = null, started_at = null
    where status = 'running' and updated_at < now() - interval '15 minutes';
  select w.id into j from wa_jobs w where w.status = 'queued' order by w.created_at limit 1 for update skip locked;
  if j is null then return; end if;
  update wa_jobs set status = 'running', worker = p_worker, started_at = now(), updated_at = now(),
                     progress = '{}', error = null
    where wa_jobs.id = j;
  return query select w.id, w.text from wa_jobs w where w.id = j;
end $$;

create or replace function wa_job_progress(p_id uuid, p_progress jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not wa_is_worker() then raise exception 'not a worker account'; end if;
  update wa_jobs set progress = p_progress, updated_at = now() where id = p_id and status = 'running';
  -- A long run is a sign of life too: the page shows the PC as on while it works.
  update wa_workers set last_seen = now() where name = (select worker from wa_jobs where id = p_id);
end $$;

create or replace function wa_finish_job(p_id uuid, p_ok boolean, p_stats jsonb, p_unknown jsonb,
                                         p_report text, p_error text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not wa_is_worker() then raise exception 'not a worker account'; end if;
  update wa_jobs set status = case when p_ok then 'done' else 'failed' end, stats = p_stats,
                     unknown_projects = p_unknown, report_html = p_report, error = p_error,
                     finished_at = now(), updated_at = now()
    where id = p_id and status = 'running';
end $$;

revoke all on function wa_claim_job(text, text), wa_job_progress(uuid, jsonb),
  wa_finish_job(uuid, boolean, jsonb, jsonb, text, text), wa_is_worker() from public, anon;
grant execute on function wa_claim_job(text, text), wa_job_progress(uuid, jsonb),
  wa_finish_job(uuid, boolean, jsonb, jsonb, text, text), wa_is_worker() to authenticated;

-- Make the processor's account the worker (use the email you gave it):
-- insert into wa_worker_accounts select id from auth.users where email = 'processor@thesharmaassociates.com';
