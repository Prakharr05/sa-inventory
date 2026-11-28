-- 011: the WhatsApp processor's reference lists move from CSV files to the database, so projects can be
-- edited on the website (WhatsApp → Projects). Seeded with the processor's data/*.csv as of 27 Nov 2026.
-- Run once in the Supabase SQL editor, after 010.
-- Anyone signed in can read them (the processor's staff account needs to); only admins change them.

create table wa_projects (
  id uuid primary key default gen_random_uuid(),
  project text not null check (btrim(project) <> ''),
  aliases text[] not null default '{}',                   -- other spellings brokers use
  sector text not null check (btrim(sector) <> ''),      -- "Sector 81", or "Other: Prithla Sector 6"
  block text not null default '',                        -- a project spread over sectors: one row per block
  updated_at timestamptz not null default now(),
  unique (project, block)
);

create table wa_sector_aliases (
  alias text primary key,                                -- lower case, e.g. "nit faridabad"
  area text not null
);

create table wa_price_bands (
  property_type text not null,
  listing_type text not null check (listing_type in ('sale', 'rent')),
  unit text not null check (unit in ('sqyd', 'sqft')),
  min_per_unit numeric not null,
  max_per_unit numeric not null check (max_per_unit >= min_per_unit),
  primary key (property_type, listing_type)
);

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger wa_projects_touch before update on wa_projects for each row execute function touch_updated_at();

alter table wa_projects enable row level security;
alter table wa_sector_aliases enable row level security;
alter table wa_price_bands enable row level security;
create policy wp_read on wa_projects for select to authenticated using (true);
create policy wp_admin on wa_projects for all to authenticated using (is_admin()) with check (is_admin());
create policy wa_read on wa_sector_aliases for select to authenticated using (true);
create policy wa_admin on wa_sector_aliases for all to authenticated using (is_admin()) with check (is_admin());
create policy wb_read on wa_price_bands for select to authenticated using (true);
create policy wb_admin on wa_price_bands for all to authenticated using (is_admin()) with check (is_admin());
revoke all on wa_projects, wa_sector_aliases, wa_price_bands from anon;

-- ---------- seed ----------
insert into wa_projects (project, aliases, sector, block) values
  ('BPTP Discovery Park', array['Discovery Park','BPTP Discovery']::text[], 'Sector 80', ''),
  ('Omaxe Royal Residency', array['Royal Residency','Omaxe Ws RR','Omaxe RR']::text[], 'Sector 79', ''),
  ('Amolik Asterwoods', array['Amolik Aster Wood','Amolik Asterwood','Asterwoods']::text[], 'Sector 98', ''),
  ('Amolik Blossom Wood', array['Blossom Wood']::text[], 'Sector 97', ''),
  ('Omaxe City', array['Omaxe City 97']::text[], 'Sector 97', ''),
  ('Mansha Oasis', '{}'::text[], 'Sector 123', ''),
  ('Mansha Orchid', '{}'::text[], 'Sector 110', ''),
  ('SRS Pearl Heights', array['SRS Pearl Height','Pearl Height']::text[], 'Sector 87', ''),
  ('KST Whispering Heights', array['KST Whispering Height','Whispering Height']::text[], 'Sector 88', ''),
  ('Summer Palm', array['Summer Palms']::text[], 'Sector 86', ''),
  ('Adore Prima', '{}'::text[], 'Sector 72', ''),
  ('BPTP District 2', array['District 2']::text[], 'Sector 86', ''),
  ('BPTP District 4', array['District 4']::text[], 'Sector 84', ''),
  ('BPTP District 5', array['District 5','Distt. 5','Distt 5','Dist 5','Bptp Distt 5']::text[], 'Sector 84', ''),
  ('BPTP District 6', array['District 6']::text[], 'Sector 84', ''),
  ('Bptp Park Elite Premium', array['Bptp parkelite','Park Elite','Park Elite Premium','Elite Premium','BPTP Elite Premium']::text[], 'Sector 84', ''),
  ('Adore Smart City', array['Adore Smart City 1','Adore Smart City-1','Adore Smart City 2','adore city 2']::text[], 'Sector 97', ''),
  ('Adore Grand', '{}'::text[], 'Sector 85', ''),
  ('Adore Prosperity', '{}'::text[], 'Sector 86', ''),
  ('Emerald Heights', array['Emrald height','Emerald Height']::text[], 'Sector 88', ''),
  ('RPS Savana', array['RPS Swana','Rps savana']::text[], 'Sector 88', ''),
  ('BPTP Pride', array['Bptp Pride Elite Floors','Pride Elite Floors','BPTP Pride Floor','Pride Floor','BPTP Pride Floors','Pride']::text[], 'Sector 77', ''),
  ('Parkland Pride', array['BPTP Parkland Pride','Parkland Pride Floors']::text[], 'Sector 77', ''),
  ('Anjani Putra', array['Anjani putra Phase - 1','Anjani putra Phase - 2','Anjani putra Phase 1','Anjani putra Phase 2','Anjani putra Phase 3']::text[], 'Other: Prithla Sector 6', ''),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 75', 'P'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 84', 'H'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 84', 'L'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 84', 'J'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 83', 'M'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 82', 'N'),
  ('RPS Palm Drive', array['RPS PALM','RPS Palm driver','RPS Palm','Palm Drive']::text[], 'Sector 88', ''),
  ('BPTP District 1', array['District 1','districtb1','District B1']::text[], 'Sector 81', ''),
  ('BPTP District 3', array['District 3']::text[], 'Sector 85', ''),
  ('Maulshree', array['Maulshree Flat']::text[], 'Sector 84', ''),
  ('Vipul Plaza', '{}'::text[], 'Sector 81', ''),
  ('Amolik Park View', '{}'::text[], 'Sector 84', ''),
  ('Auric City', '{}'::text[], 'Sector 82', ''),
  ('Florida', '{}'::text[], 'Sector 82', ''),
  ('Adore Legend', '{}'::text[], 'Sector 84', ''),
  ('Adore Samriddhi', array['Sapec Samriddhi','SAPEC SAMRDDHI SOCIETY','Samriddhi','Samrddhi','Adore Samriddhi Society','SAMRDDHI SOCIETY']::text[], 'Sector 89', ''),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 85', 'A'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 85', 'B'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 85', 'C'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 85', 'D'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 85', 'E'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 89', 'G'),
  ('BPTP', array['Bptp']::text[], 'Sector 85', 'A'),
  ('BPTP', array['Bptp']::text[], 'Sector 85', 'B'),
  ('BPTP', array['Bptp']::text[], 'Sector 85', 'C'),
  ('BPTP', array['Bptp']::text[], 'Sector 85', 'D'),
  ('BPTP', array['Bptp']::text[], 'Sector 85', 'E'),
  ('BPTP', array['Bptp']::text[], 'Sector 89', 'G'),
  ('BPTP', array['Bptp']::text[], 'Sector 83', 'M'),
  ('BPTP', array['Bptp']::text[], 'Sector 84', 'L'),
  ('BPTP', array['Bptp']::text[], 'Sector 82', 'N'),
  ('Honour Homes', array['Hounar Homes','Honor Homes','Honour Home']::text[], 'Sector 89', ''),
  ('Puri Aman Vilas', array['Puri Aman Villa','Aman Vilas','Aman Villa','Amanvilaas','Amanvilaas Olive Court','Puri Amanvillas Olive Court','Puri Manvillas','Amanvillas']::text[], 'Sector 89', ''),
  ('Puri Luxuria', array['Puri Anvilllas Luxuria','Luxuria']::text[], 'Sector 89', ''),
  ('Puri Pranayam', array['Pranayam','Puri Parnayam','Parnayam']::text[], 'Sector 85', ''),
  ('Puri Pratham', array['Pratham']::text[], 'Sector 84', ''),
  ('Princess Park', array['Princes Park']::text[], 'Sector 86', ''),
  ('Piyush Heights', array['Piyush Height']::text[], 'Sector 89', ''),
  ('Omaxe Heights', array['Omaxe Height']::text[], 'Sector 86', ''),
  ('Grandeura', array['Grandura','Granduera','Bptp Park Grandura','Park Grandeura']::text[], 'Sector 82', ''),
  ('Adore Happy Homes', array['Adore Happy Homes Exclusive','Ador Happy Home','Adore Happy Home','Happy Homes']::text[], 'Sector 86', ''),
  ('Era Redwood Residency', array['Era Redwood','Redwood Residency']::text[], 'Sector 78', ''),
  ('KLJ Greens', array['KLJ Green']::text[], 'Sector 77', ''),
  ('Omaxe World Street', array['Worldstreet','Omaxe Worldstreet','World Street']::text[], 'Sector 79', ''),
  ('Green Power', array['Green Power Society']::text[], 'Sector 75', ''),
  ('BPTP Resort', array['Bptp Resorts']::text[], 'Sector 75', ''),
  ('TDI Grand Retreat', array['Grand Retreat','TDI Retreat','TDI Retired']::text[], 'Sector 88', ''),
  ('SRS Residency', '{}'::text[], 'Sector 88', ''),
  ('SRS Royal Hills', array['Royal Hills']::text[], 'Sector 87', ''),
  ('Ozone Park', '{}'::text[], 'Sector 86', ''),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 88', 'F'),
  ('BPTP', array['Bptp']::text[], 'Sector 88', 'F'),
  ('Habitat', '{}'::text[], 'Sector 77', ''),
  ('Kohinoor', '{}'::text[], 'Sector 88', ''),
  ('Vashisht Heights', array['Vashishth Hight','Vashishth Heights','Vashisth Height','Vashisht Height','Vashishth Height','Vashisht']::text[], 'Sector 87', ''),
  ('Omaxe Spa Village', array['Omaxe Spa Villages']::text[], 'Sector 78', ''),
  ('Omaxe The Forest Spa', array['Omaxe Forest Spa','Forest Spa']::text[], 'Sector 43', ''),
  ('Amolik Sankalp', array['Sankalp']::text[], 'Sector 85', ''),
  ('BPTP Parklands', array['Parkland Plots','Parklands','Bptp Parkland']::text[], 'Sector 83', 'M'),
  ('AQ', array['AQ Block']::text[], 'Sector 81', ''),
  ('BPTP', array['Bptp']::text[], 'Sector 81', 'AQ'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 77', 'PC'),
  ('BPTP', array['Bptp']::text[], 'Sector 77', 'PC'),
  ('Godrej Sec 83', array['Godrej Symphony','Godrej Orchard','Godrej Orchid','Godrej Vibe','Godrej Plot','Godrej']::text[], 'Sector 83', ''),
  ('Navraj', array['Navraj Plots','Navraj Plot File']::text[], 'Sector 20', ''),
  ('BPTP', array['Bptp']::text[], 'Sector 75', 'P'),
  ('BPTP', array['Bptp']::text[], 'Sector 84', 'H'),
  ('BPTP', array['Bptp']::text[], 'Sector 84', 'J'),
  ('BPTP', array['Bptp']::text[], 'Sector 77', 'PE'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 77', 'PE'),
  ('Soha Olive Town', array['Olive Town','Soha Olivie Town','Soha Olive Town 98']::text[], 'Sector 98', ''),
  ('Soha Neal City', array['Neal City']::text[], 'Sector 98', ''),
  ('RPS Auria', array['Auria','RPS Aurea']::text[], 'Sector 88', ''),
  ('SRS Pearl Floors', array['SRS Pearl Floor','Pearl Floor','Pearl Floors']::text[], 'Sector 87', ''),
  ('Eden Estate', array['Eden','Bptp Eden','Eden Estates']::text[], 'Sector 81', ''),
  ('BPTP District Walk', array['District Walk','Dist Walk','Bptp District Walk']::text[], 'Sector 81', ''),
  ('SPR Imperial Estate', array['SPR Imperial','SPR Society','SPR Imperial Estates']::text[], 'Sector 82', ''),
  ('BPTP The Deck', array['The Deck','Bptp Deck']::text[], 'Sector 82', ''),
  ('Adore Presidential World 1', array['Adore Presidential','Adore Presidential 1','Adore Presidential World']::text[], 'Sector 84', ''),
  ('Adore Presidential World 2', array['Adore Presidential 2','Adore Presidential 2.0','Adore Presidential World 2.0']::text[], 'Sector 97', ''),
  ('Coral', array['Coral Floors']::text[], 'Sector 81', ''),
  ('Volit', array['VL','Volit Floors']::text[], 'Sector 81', ''),
  ('BPTP', array['Bptp']::text[], 'Sector 75', 'R'),
  ('BPTP', array['Bptp']::text[], 'Sector 75', 'T'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 75', 'R'),
  ('BPTP Elite Floors', array['Bptp Elite Floors','Elite Floors','Elite Floor','BPTP Elite Floor','Bptp Elite floor']::text[], 'Sector 75', 'T');

insert into wa_sector_aliases (alias, area) values
  ('nit', 'NIT'),
  ('n.i.t', 'NIT'),
  ('n.i.t.', 'NIT'),
  ('nit faridabad', 'NIT'),
  ('neharpar', 'Neharpar'),
  ('nehar par', 'Neharpar'),
  ('neharpaar', 'Neharpar'),
  ('nehar paar', 'Neharpar'),
  ('neharpar faridabad', 'Neharpar'),
  ('greater faridabad', 'Greater Faridabad'),
  ('gr faridabad', 'Greater Faridabad'),
  ('gr. faridabad', 'Greater Faridabad'),
  ('greater fbd', 'Greater Faridabad'),
  ('gr. fbd', 'Greater Faridabad'),
  ('old faridabad', 'Old Faridabad'),
  ('old fbd', 'Old Faridabad'),
  ('ballabgarh', 'Ballabgarh'),
  ('ballabhgarh', 'Ballabgarh'),
  ('ballabgadh', 'Ballabgarh'),
  ('ballabhgadh', 'Ballabgarh'),
  ('greenfield', 'Greenfield Colony'),
  ('greenfield colony', 'Greenfield Colony'),
  ('green field colony', 'Greenfield Colony'),
  ('green field', 'Greenfield Colony'),
  ('surajkund', 'Surajkund'),
  ('suraj kund', 'Surajkund');

insert into wa_price_bands (property_type, listing_type, unit, min_per_unit, max_per_unit) values
  ('plot', 'sale', 'sqyd', 20000, 500000),
  ('land', 'sale', 'sqyd', 500, 200000),
  ('builder_floor', 'sale', 'sqyd', 10000, 300000),
  ('kothi', 'sale', 'sqyd', 30000, 600000),
  ('shop', 'sale', 'sqyd', 50000, 2000000),
  ('office', 'sale', 'sqft', 3000, 40000),
  ('flat', 'sale', 'sqft', 2000, 25000),
  ('other', 'sale', 'sqyd', 1000, 2000000),
  ('builder_floor', 'rent', 'sqyd', 30, 1000),
  ('kothi', 'rent', 'sqyd', 30, 1500),
  ('flat', 'rent', 'sqft', 5, 100),
  ('shop', 'rent', 'sqyd', 50, 5000),
  ('office', 'rent', 'sqft', 10, 300),
  ('plot', 'rent', 'sqyd', 5, 500),
  ('land', 'rent', 'sqyd', 1, 200),
  ('other', 'rent', 'sqyd', 1, 5000);
