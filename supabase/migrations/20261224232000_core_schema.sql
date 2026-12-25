-- Core schema: the memolib data model.
--
-- Four content tables (dirs, memos, tags, assets) and one edge table (rels).
-- Structure is expressed as rels, not as parent columns:
--   contains   dir -> dir | memo | asset     (one parent per entity)
--   tagged_as  dir | memo | asset -> tag
--   attached   asset -> memo
--
-- A rel can point at any of the four content tables. So that both ends are
-- real foreign keys, every content row also has a row in `entities`, a
-- registry of (id, kind) maintained by triggers.

create type public.entity_kind as enum ('dir', 'memo', 'tag', 'asset');
create type public.rel_type as enum ('contains', 'tagged_as', 'attached');

-- ---------------------------------------------------------------------------
-- Entity registry
-- ---------------------------------------------------------------------------

create table public.entities (
  id uuid primary key,
  kind public.entity_kind not null,
  unique (id, kind)
);

comment on table public.entities is
  'Registry of every content row. Maintained by triggers; never written directly.';

-- ---------------------------------------------------------------------------
-- Content tables
-- ---------------------------------------------------------------------------

create table public.dirs (
  id uuid primary key default gen_random_uuid(),
  kind public.entity_kind not null default 'dir' check (kind = 'dir'),
  system boolean not null default false,
  title text not null check (length(title) > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (id, kind) references public.entities (id, kind) on delete cascade
);

create table public.memos (
  id uuid primary key default gen_random_uuid(),
  kind public.entity_kind not null default 'memo' check (kind = 'memo'),
  system boolean not null default false,
  title text not null check (length(title) > 0),
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (id, kind) references public.entities (id, kind) on delete cascade
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  kind public.entity_kind not null default 'tag' check (kind = 'tag'),
  system boolean not null default false,
  name text not null check (length(name) > 0),
  -- oklch background colour of the tag chip: lightness, chroma, hue.
  color jsonb not null default '{"l": 0.94, "c": 0, "h": 0}'::jsonb,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (id, kind) references public.entities (id, kind) on delete cascade,
  constraint tags_color_shape check (
    jsonb_typeof(color -> 'l') = 'number'
    and jsonb_typeof(color -> 'c') = 'number'
    and jsonb_typeof(color -> 'h') = 'number'
    and (color ->> 'l')::numeric between 0 and 1
    and (color ->> 'c')::numeric between 0 and 0.4
    and (color ->> 'h')::numeric between 0 and 360
  )
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  kind public.entity_kind not null default 'asset' check (kind = 'asset'),
  system boolean not null default false,
  name text not null check (length(name) > 0),
  ext text not null default '',
  size bigint not null check (size >= 0),
  mime text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (id, kind) references public.entities (id, kind) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Rels
-- ---------------------------------------------------------------------------

create table public.rels (
  id uuid primary key default gen_random_uuid(),
  system boolean not null default false,
  type public.rel_type not null,
  from_id uuid not null,
  -- The kinds are filled in from the registry by a trigger; callers give ids.
  from_kind public.entity_kind not null,
  to_id uuid not null,
  to_kind public.entity_kind not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (from_id, from_kind) references public.entities (id, kind) on delete cascade,
  foreign key (to_id, to_kind) references public.entities (id, kind) on delete cascade,
  constraint rels_no_self check (from_id <> to_id),
  constraint rels_unique unique (type, from_id, to_id),
  constraint rels_kinds check (
    (type = 'contains' and from_kind = 'dir' and to_kind in ('dir', 'memo', 'asset'))
    or (type = 'tagged_as' and from_kind in ('dir', 'memo', 'asset') and to_kind = 'tag')
    or (type = 'attached' and from_kind = 'asset' and to_kind = 'memo')
  )
);

-- An entity has at most one parent.
create unique index rels_one_parent on public.rels (to_id) where type = 'contains';
create index rels_from on public.rels (from_id, type);
create index rels_to on public.rels (to_id, type);

-- Trash listings.
create index dirs_trashed on public.dirs (deleted_at) where deleted_at is not null;
create index memos_trashed on public.memos (deleted_at) where deleted_at is not null;
create index tags_trashed on public.tags (deleted_at) where deleted_at is not null;
create index assets_trashed on public.assets (deleted_at) where deleted_at is not null;

-- ---------------------------------------------------------------------------
-- Trigger functions
-- ---------------------------------------------------------------------------

-- Keeps `entities` in step with the content tables.
-- SECURITY DEFINER because API roles have no write access to `entities`:
-- the registry must only ever change as a side effect of a content row.
create function public.entity_register() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.entities (id, kind) values (new.id, new.kind);
  return new;
end;
$$;

create function public.entity_unregister() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Cascades to every rel that touches the entity.
  delete from public.entities where id = old.id;
  return old;
end;
$$;

create function public.entity_id_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.id <> old.id then
    raise exception 'id cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- System rows ship with memolib. API users cannot create, change or delete
-- them. Migrations, which run as the database owner, can.
create function public.guard_system() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return coalesce(new, old);
  end if;
  if tg_op = 'INSERT' then
    if new.system then
      raise exception 'system rows cannot be created through the API'
        using errcode = 'P0001', detail = 'system_immutable';
    end if;
    return new;
  end if;
  if old.system then
    raise exception 'system rows cannot be changed or deleted'
      using errcode = 'P0001', detail = 'system_immutable';
  end if;
  if tg_op = 'UPDATE' and new.system then
    raise exception 'a row cannot be made a system row'
      using errcode = 'P0001', detail = 'system_immutable';
  end if;
  return coalesce(new, old);
end;
$$;

-- Fills in from_kind and to_kind from the registry.
create function public.rel_resolve_kinds() returns trigger
language plpgsql set search_path = '' as $$
begin
  select e.kind into new.from_kind from public.entities e where e.id = new.from_id;
  if not found then
    raise exception 'entity % does not exist', new.from_id using errcode = '23503';
  end if;
  select e.kind into new.to_kind from public.entities e where e.id = new.to_id;
  if not found then
    raise exception 'entity % does not exist', new.to_id using errcode = '23503';
  end if;
  return new;
end;
$$;

-- Rejects a `contains` rel that would put a folder inside itself.
create function public.rel_no_cycle() returns trigger
language plpgsql set search_path = '' as $$
declare
  is_cycle boolean;
begin
  -- Only folder-in-folder rels can form a cycle. Anything else is left to the
  -- kind check on the table.
  if new.type <> 'contains' or new.from_kind <> 'dir' or new.to_kind <> 'dir' then
    return new;
  end if;
  -- Walk up from the new parent; reaching the child means a cycle.
  with recursive ancestors as (
    select new.from_id as id
    union
    select r.from_id
    from public.rels r
    join ancestors a on r.to_id = a.id
    where r.type = 'contains'
  )
  select exists (select 1 from ancestors where id = new.to_id) into is_cycle;
  if is_cycle then
    raise exception 'a folder cannot be moved inside itself'
      using errcode = 'P0001', detail = 'cycle_detected';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
-- Triggers of one kind fire in name order, hence the numbers.

do $$
declare
  t text;
begin
  foreach t in array array['dirs', 'memos', 'tags', 'assets'] loop
    execute format(
      'create trigger %1$s_10_guard_system before insert or update or delete on public.%1$s
         for each row execute function public.guard_system()', t);
    execute format(
      'create trigger %1$s_20_register before insert on public.%1$s
         for each row execute function public.entity_register()', t);
    execute format(
      'create trigger %1$s_20_id_immutable before update on public.%1$s
         for each row execute function public.entity_id_immutable()', t);
    execute format(
      'create trigger %1$s_30_set_updated_at before update on public.%1$s
         for each row execute function public.set_updated_at()', t);
    execute format(
      'create trigger %1$s_90_unregister after delete on public.%1$s
         for each row execute function public.entity_unregister()', t);
  end loop;
end;
$$;

create trigger rels_10_guard_system before insert or update or delete on public.rels
  for each row execute function public.guard_system();
create trigger rels_20_resolve_kinds before insert or update of from_id, to_id on public.rels
  for each row execute function public.rel_resolve_kinds();
create trigger rels_30_no_cycle before insert or update of from_id, to_id, type on public.rels
  for each row execute function public.rel_no_cycle();
create trigger rels_40_set_updated_at before update on public.rels
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
-- Stage 1 is single-owner with sign-ups off: any signed-in user has full
-- access, and anonymous requests have none. Per-user ownership comes with
-- multi-user support.

alter table public.entities enable row level security;
alter table public.dirs enable row level security;
alter table public.memos enable row level security;
alter table public.tags enable row level security;
alter table public.assets enable row level security;
alter table public.rels enable row level security;

revoke all on public.entities, public.dirs, public.memos, public.tags, public.assets, public.rels
  from anon, authenticated;

grant select on public.entities to authenticated;
grant select, insert, update, delete
  on public.dirs, public.memos, public.tags, public.assets, public.rels
  to authenticated;

create policy entities_read on public.entities
  for select to authenticated using (true);

create policy dirs_all on public.dirs
  for all to authenticated using (true) with check (true);
create policy memos_all on public.memos
  for all to authenticated using (true) with check (true);
create policy tags_all on public.tags
  for all to authenticated using (true) with check (true);
create policy assets_all on public.assets
  for all to authenticated using (true) with check (true);
create policy rels_all on public.rels
  for all to authenticated using (true) with check (true);

-- Trigger functions are not callable through the API, but say so explicitly.
revoke execute on function
  public.entity_register(),
  public.entity_unregister(),
  public.entity_id_immutable(),
  public.set_updated_at(),
  public.guard_system(),
  public.rel_resolve_kinds(),
  public.rel_no_cycle()
from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- System content
-- ---------------------------------------------------------------------------
-- Fixed ids: the web app refers to these rows as constants.

insert into public.dirs (id, system, title, sort_order) values
  ('00000000-0000-4000-8000-000000000001', true, 'memoLib root', 0),
  ('00000000-0000-4000-8000-000000000002', true, 'memoLib userspace', 0);

insert into public.tags (id, system, name, color) values
  ('00000000-0000-4000-8000-000000000010', true, 'starred', '{"l": 0.94, "c": 0.04, "h": 75}'),
  ('00000000-0000-4000-8000-000000000011', true, 'pinned', '{"l": 0.94, "c": 0.04, "h": 240}');

insert into public.rels (id, system, type, from_id, to_id) values
  ('00000000-0000-4000-8000-000000000020', true, 'contains',
   '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002');
