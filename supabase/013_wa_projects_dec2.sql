-- Project sectors confirmed on 2 Dec 2026 (from the "Project sectors to confirm" sheet).
-- Run once in Supabase → SQL Editor. Safe to run again: existing rows are updated, aliases merged.

insert into wa_projects (project, aliases, sector, block) values
  -- BPTP blocks
  ('BPTP', array['Bptp']::text[], 'Sector 77', 'PB'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 77', 'PB'),
  ('BPTP', array['Bptp']::text[], 'Sector 76', 'U'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 76', 'U'),
  ('BPTP', array['Bptp']::text[], 'Sector 76', 'Y'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 76', 'Y'),
  ('BPTP', array['Bptp']::text[], 'Sector 83', 'LM'),
  ('BPTP Parklands', array['Parkland Plots','Parklands','Bptp Parkland']::text[], 'Sector 83', 'LM'),
  -- Habitat was Sector 77
  ('Habitat', array['Habitate']::text[], 'Sector 78', ''),
  -- New projects
  ('Raghunandan', '{}'::text[], 'Sector 112', ''),
  ('Auric Green Avenue', '{}'::text[], 'Sector 85', ''),
  ('Emerald Anandam', array['Emerald Andamam','Emerald Aanandam','Aanandam Residency']::text[], 'Sector 89', ''),
  ('Emerald Anmol', '{}'::text[], 'Sector 88', ''),
  ('KLJ Platinum Plus', array['KLJ Platinum']::text[], 'Sector 77', ''),
  ('Bhumika', array['Bhumika 114']::text[], 'Other: Tigaon Road', ''),
  ('Neoliv', array['Neo Live','Neo Liv','Godrej Neoliv']::text[], 'Sector 83', '')
on conflict (project, block) do update
  set sector = excluded.sector,
      aliases = array(select distinct a from unnest(wa_projects.aliases || excluded.aliases) as a);
