-- 009: BHK on properties. A flat may have a BHK and no size (brokers rarely quote sq ft);
-- every other type still needs a size. Run once in the Supabase SQL editor, after 008.

alter table properties add column bhk text check (bhk ~ '^[0-9]{1,2}(\+[0-9])?$');   -- "3", "3+1"
alter table properties alter column size_sqyd drop not null;                         -- "> 0" still applies when set
alter table properties add constraint size_or_flat_bhk
  check (size_sqyd is not null or (property_type = 'flat' and bhk is not null));

-- Website view: add bhk (new columns go at the end of a view).
create or replace view public_listings as
  select id, property_type, listing_type, sector, size_sqyd, floor, facing,
         park_facing, price_inr, photos, updated_at, noc, bhk
  from properties
  where is_public and status = 'available';

-- ---------- save_property: same as 006 + bhk ----------
create or replace function save_property(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := coalesce(nullif(p->>'id','')::uuid, gen_random_uuid());
  v_owner uuid;
begin
  if coalesce(p->>'owner_phone','') <> '' then
    insert into contacts (name, phone, role)
    values (nullif(p->>'owner_name',''), p->>'owner_phone',
            case when p->>'source' = 'co_broker' then 'co_broker' else 'owner' end)
    on conflict (phone) do update
      set name = coalesce(nullif(excluded.name,''), contacts.name)
    returning id into v_owner;
  end if;

  insert into properties as t (
    id, property_type, listing_type, sector, size_sqyd, floor, facing, park_facing,
    price_inr, status, source, exclusive, owner_id, notes, photos, is_public, last_verified_at, noc, bhk
  ) values (
    v_id,
    (p->>'property_type')::property_type,
    coalesce(nullif(p->>'listing_type',''),'sale')::listing_type,
    p->>'sector',
    (p->>'size_sqyd')::numeric,
    nullif(p->>'floor',''),
    nullif(p->>'facing','')::facing_dir,
    coalesce((p->>'park_facing')::boolean, false),
    (p->>'price_inr')::bigint,
    coalesce(nullif(p->>'status',''),'available')::property_status,
    coalesce(nullif(p->>'source',''),'direct_owner')::source_type,
    coalesce((p->>'exclusive')::boolean, false),
    v_owner,
    nullif(p->>'notes',''),
    coalesce(array(select jsonb_array_elements_text(p->'photos')), '{}'),
    coalesce((p->>'is_public')::boolean, false),
    now(),
    nullif(p->>'noc','')::noc_status,
    nullif(p->>'bhk','')
  )
  on conflict (id) do update set
    property_type = excluded.property_type, listing_type = excluded.listing_type,
    sector = excluded.sector, size_sqyd = excluded.size_sqyd, floor = excluded.floor,
    facing = excluded.facing, park_facing = excluded.park_facing, price_inr = excluded.price_inr,
    status = excluded.status, source = excluded.source, exclusive = excluded.exclusive,
    owner_id = coalesce(excluded.owner_id, t.owner_id), notes = excluded.notes,
    photos = excluded.photos, is_public = excluded.is_public, last_verified_at = now(),
    noc = excluded.noc, bhk = excluded.bhk;

  return v_id;
end $$;

-- ---------- import_properties: same as 006 + bhk ----------
create or replace function import_properties(p_rows jsonb, p_file_name text default null)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_batch uuid;
  r jsonb;
  v_owner uuid;
begin
  insert into import_batches (file_name, row_count)
  values (p_file_name, jsonb_array_length(p_rows))
  returning id into v_batch;

  for r in select * from jsonb_array_elements(p_rows) loop
    v_owner := null;
    if coalesce(r->>'owner_phone','') <> '' then
      insert into contacts (name, phone, role)
      values (nullif(r->>'owner_name',''), r->>'owner_phone',
              case when r->>'source' = 'co_broker' then 'co_broker' else 'owner' end)
      on conflict (phone) do update
        set name = coalesce(contacts.name, excluded.name)
      returning id into v_owner;
    end if;

    insert into properties (
      property_type, listing_type, sector, size_sqyd, floor, facing, park_facing,
      price_inr, status, source, exclusive, owner_id, notes, batch_id, noc, bhk
    ) values (
      (r->>'property_type')::property_type,
      coalesce(nullif(r->>'listing_type',''),'sale')::listing_type,
      r->>'sector',
      (r->>'size_sqyd')::numeric,
      nullif(r->>'floor',''),
      nullif(r->>'facing','')::facing_dir,
      coalesce((r->>'park_facing')::boolean, false),
      (r->>'price_inr')::bigint,
      coalesce(nullif(r->>'status',''),'available')::property_status,
      coalesce(nullif(r->>'source',''),'direct_owner')::source_type,
      coalesce((r->>'exclusive')::boolean, false),
      v_owner,
      nullif(r->>'notes',''),
      v_batch,
      nullif(r->>'noc','')::noc_status,
      nullif(r->>'bhk','')
    );
  end loop;

  return v_batch;
end $$;

-- ---------- Matching: a flat with no size still matches; the lead's size range is skipped for it ----------
create or replace function lead_fits(l leads, p properties) returns boolean
language sql immutable as $$
  select p.status = 'available'
    and p.listing_type = l.wants
    and (cardinality(l.property_types) = 0 or p.property_type = any (l.property_types))
    and (cardinality(l.sectors) = 0 or p.sector = any (l.sectors))
    and (p.size_sqyd is null or l.size_min is null or p.size_sqyd >= l.size_min)
    and (p.size_sqyd is null or l.size_max is null or p.size_sqyd <= l.size_max)
    and (p.price_inr is null or l.budget_min is null or p.price_inr >= l.budget_min * 0.9)
    and (p.price_inr is null or l.budget_max is null or p.price_inr <= l.budget_max * 1.1);
$$;

-- ---------- Duplicate check with BHK: a flat with no size compares by BHK (and floor, if both have one) ----------
create or replace function similar_property_exists(
  p_sector text, p_type property_type, p_listing listing_type, p_size numeric, p_price bigint,
  p_bhk text, p_floor text default null
) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from properties
    where sector = p_sector and property_type = p_type and listing_type = p_listing and status <> 'sold'
      and (case when p_size is not null or size_sqyd is not null then size_sqyd = p_size
                else bhk = p_bhk and (p_floor is null or floor is null or lower(floor) = lower(p_floor)) end)
      and (p_price is null or price_inr is null
           or abs(price_inr - p_price) <= 0.05 * greatest(price_inr, p_price)));
$$;
revoke execute on function similar_property_exists(text, property_type, listing_type, numeric, bigint, text, text) from public, anon;
grant execute on function similar_property_exists(text, property_type, listing_type, numeric, bigint, text, text) to authenticated;
