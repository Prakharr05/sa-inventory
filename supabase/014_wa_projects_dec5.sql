-- Project sectors confirmed on 5 Dec 2026 (sheet tab "4 Dec").
-- Run once in Supabase → SQL Editor. Safe to run again: existing rows are updated, aliases merged.

insert into wa_projects (project, aliases, sector, block) values
  ('Princess Park', array['Princes Park','Bptp Princess Park','BPTP Princess Park']::text[], 'Sector 86', ''),
  ('BPTP', array['Bptp']::text[], 'Sector 76', 'V'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 76', 'V'),
  ('BPTP', array['Bptp']::text[], 'Sector 78', 'PF'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 78', 'PF')
on conflict (project, block) do update
  set sector = excluded.sector,
      aliases = array(select distinct a from unnest(wa_projects.aliases || excluded.aliases) as a);
