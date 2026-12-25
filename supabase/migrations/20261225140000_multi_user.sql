-- Multi-user: every row belongs to the user who made it.
--
-- Until now any signed-in user saw everything, which was right for a single
-- owner with sign-ups off. This migration turns the same tables into a
-- multi-tenant store, so sign-ups can be opened:
--
--   * every row gets an owner, filled in from the session;
--   * row-level security narrows each table to its owner's rows;
--   * the foreign keys carry the owner too, so a rel cannot join two users'
--     items even if a policy were wrong;
--   * the system folders and tags stop being shared rows with fixed ids and
--     become a set per user, created when the account is;
--   * stored files are narrowed to their uploader.
--
-- An existing single-owner database is kept: everything in it is given to
-- its oldest account.
-- See docs/decisions/0005-multi-user-ownership.md.

-- ---------------------------------------------------------------------------
-- 1. Owner columns
-- ---------------------------------------------------------------------------

alter table public.entities add column owner_id uuid;
alter table public.dirs add column owner_id uuid;
alter table public.memos add column owner_id uuid;
alter table public.tags add column owner_id uuid;
alter table public.assets add column owner_id uuid;
alter table public.rels add column owner_id uuid;

-- Which system row this is, for the rows that are. The app finds its system
-- folders and tags by this name instead of by a fixed id.
alter table public.dirs add column system_key text
  check (system_key in ('root', 'userspace'));
alter table public.tags add column system_key text
  check (system_key in ('starred', 'pinned'));

-- ---------------------------------------------------------------------------
-- 2. Existing rows
-- ---------------------------------------------------------------------------
-- User triggers are off for the backfill: it is not an edit, so it must not
-- touch updated_at, and the system-row guard has nothing to say about it.

alter table public.dirs disable trigger user;
alter table public.memos disable trigger user;
alter table public.tags disable trigger user;
alter table public.assets disable trigger user;
alter table public.rels disable trigger user;

do $$
declare
  first_user uuid;
begin
  select u.id into first_user from auth.users u order by u.created_at, u.id limit 1;

  if first_user is null then
    -- A new database: the only rows are the shared system rows the first
    -- migration made. They are replaced by per-user ones.
    delete from public.rels;
    delete from public.dirs;
    delete from public.memos;
    delete from public.tags;
    delete from public.assets;
    delete from public.entities;
  else
    update public.entities set owner_id = first_user;
    update public.dirs set owner_id = first_user;
    update public.memos set owner_id = first_user;
    update public.tags set owner_id = first_user;
    update public.assets set owner_id = first_user;
    update public.rels set owner_id = first_user;
    update public.dirs set system_key = 'root'
      where id = '00000000-0000-4000-8000-000000000001';
    update public.dirs set system_key = 'userspace'
      where id = '00000000-0000-4000-8000-000000000002';
    update public.tags set system_key = 'starred'
      where id = '00000000-0000-4000-8000-000000000010';
    update public.tags set system_key = 'pinned'
      where id = '00000000-0000-4000-8000-000000000011';
  end if;
end;
$$;

alter table public.dirs enable trigger user;
alter table public.memos enable trigger user;
alter table public.tags enable trigger user;
alter table public.assets enable trigger user;
alter table public.rels enable trigger user;

-- ---------------------------------------------------------------------------
-- 3. Constraints
-- ---------------------------------------------------------------------------

-- The owner defaults to the caller. A migration or script, which has no
-- session, must name the owner.
do $$
declare
  t text;
begin
  foreach t in array array['entities', 'dirs', 'memos', 'tags', 'assets', 'rels'] loop
    execute format('alter table public.%I alter column owner_id set not null', t);
    execute format('alter table public.%I alter column owner_id set default auth.uid()', t);
    -- Deleting an account deletes its library.
    execute format(
      'alter table public.%1$I add constraint %1$s_owner_fkey
         foreign key (owner_id) references auth.users (id) on delete cascade', t);
    execute format('create index %1$s_owner on public.%1$I (owner_id)', t);
  end loop;
end;
$$;

-- The registry now records the owner, and every reference to it includes the
-- owner. A content row can only register under its own owner, and both ends
-- of a rel must have the rel's owner: one user's folder cannot contain, tag
-- or attach another user's item, whatever the policies say.
alter table public.entities add constraint entities_id_kind_owner_key unique (id, kind, owner_id);

alter table public.dirs drop constraint dirs_id_kind_fkey;
alter table public.memos drop constraint memos_id_kind_fkey;
alter table public.tags drop constraint tags_id_kind_fkey;
alter table public.assets drop constraint assets_id_kind_fkey;
alter table public.rels drop constraint rels_from_id_from_kind_fkey;
alter table public.rels drop constraint rels_to_id_to_kind_fkey;

alter table public.dirs add constraint dirs_entity_fkey
  foreign key (id, kind, owner_id) references public.entities (id, kind, owner_id) on delete cascade;
alter table public.memos add constraint memos_entity_fkey
  foreign key (id, kind, owner_id) references public.entities (id, kind, owner_id) on delete cascade;
alter table public.tags add constraint tags_entity_fkey
  foreign key (id, kind, owner_id) references public.entities (id, kind, owner_id) on delete cascade;
alter table public.assets add constraint assets_entity_fkey
  foreign key (id, kind, owner_id) references public.entities (id, kind, owner_id) on delete cascade;
alter table public.rels add constraint rels_from_fkey
  foreign key (from_id, from_kind, owner_id)
  references public.entities (id, kind, owner_id) on delete cascade;
alter table public.rels add constraint rels_to_fkey
  foreign key (to_id, to_kind, owner_id)
  references public.entities (id, kind, owner_id) on delete cascade;

alter table public.entities drop constraint entities_id_kind_key;

-- One of each system row per user; a system row has a key, others do not.
create unique index dirs_system_key on public.dirs (owner_id, system_key)
  where system_key is not null;
create unique index tags_system_key on public.tags (owner_id, system_key)
  where system_key is not null;
alter table public.dirs add constraint dirs_system_key_iff_system
  check ((system_key is not null) = system);
alter table public.tags add constraint tags_system_key_iff_system
  check ((system_key is not null) = system);

-- ---------------------------------------------------------------------------
-- 4. Triggers
-- ---------------------------------------------------------------------------

create or replace function public.entity_register() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.entities (id, kind, owner_id) values (new.id, new.kind, new.owner_id);
  return new;
end;
$$;

-- A row cannot change hands. The policies already stop a user giving a row
-- away; this also stops it for anything that bypasses them.
create function public.owner_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.owner_id <> old.owner_id then
    raise exception 'owner cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.owner_immutable() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['dirs', 'memos', 'tags', 'assets', 'rels'] loop
    execute format(
      'create trigger %1$s_15_owner_immutable before update on public.%1$s
         for each row execute function public.owner_immutable()', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. A library for each account
-- ---------------------------------------------------------------------------

-- Creates the system folders and tags for a user. Does nothing if they are
-- already there.
-- SECURITY DEFINER because system rows cannot be created through the API,
-- and because it runs from a trigger on auth.users, as the Auth service.
create function internal.provision_user(uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  root_id uuid;
  userspace_id uuid;
begin
  if exists (select 1 from public.dirs d where d.owner_id = uid and d.system_key = 'root') then
    return;
  end if;

  insert into public.dirs (owner_id, system, system_key, title)
  values (uid, true, 'root', 'memolib root')
  returning id into root_id;
  insert into public.dirs (owner_id, system, system_key, title)
  values (uid, true, 'userspace', 'memolib userspace')
  returning id into userspace_id;
  insert into public.rels (owner_id, system, type, from_id, to_id)
  values (uid, true, 'contains', root_id, userspace_id);

  insert into public.tags (owner_id, system, system_key, name, color) values
    (uid, true, 'starred', 'starred', '{"l": 0.94, "c": 0.04, "h": 75}'),
    (uid, true, 'pinned', 'pinned', '{"l": 0.94, "c": 0.04, "h": 240}');
end;
$$;
revoke execute on function internal.provision_user(uuid) from public, anon, authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform internal.provision_user(new.id);
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that already exist. The oldest one keeps the original system
-- rows, so this only adds libraries for any others.
select internal.provision_user(u.id) from auth.users u;

-- ---------------------------------------------------------------------------
-- 6. Policies
-- ---------------------------------------------------------------------------
-- `(select auth.uid())` rather than `auth.uid()`: the planner then evaluates
-- it once per statement instead of once per row.

drop policy entities_read on public.entities;
drop policy dirs_all on public.dirs;
drop policy memos_all on public.memos;
drop policy tags_all on public.tags;
drop policy assets_all on public.assets;
drop policy rels_all on public.rels;

create policy entities_owner_read on public.entities
  for select to authenticated using (owner_id = (select auth.uid()));

do $$
declare
  t text;
begin
  foreach t in array array['dirs', 'memos', 'tags', 'assets', 'rels'] loop
    execute format(
      'create policy %1$s_owner on public.%1$I for all to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- Stored files: each user reaches only the files they uploaded. Storage
-- records the uploader in owner_id.
drop policy assets_bucket_select on storage.objects;
drop policy assets_bucket_insert on storage.objects;
drop policy assets_bucket_update on storage.objects;
drop policy assets_bucket_delete on storage.objects;

create policy assets_bucket_owner_select on storage.objects
  for select to authenticated
  using (bucket_id = 'assets' and owner_id = (select auth.uid())::text);
create policy assets_bucket_owner_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'assets' and owner_id = (select auth.uid())::text);
create policy assets_bucket_owner_update on storage.objects
  for update to authenticated
  using (bucket_id = 'assets' and owner_id = (select auth.uid())::text)
  with check (bucket_id = 'assets' and owner_id = (select auth.uid())::text);
create policy assets_bucket_owner_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'assets' and owner_id = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- 7. hydrate() says which rows are the system ones
-- ---------------------------------------------------------------------------

create or replace function public.hydrate() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'system', jsonb_build_object(
      'root', (select d.id from public.dirs d where d.system_key = 'root'),
      'userspace', (select d.id from public.dirs d where d.system_key = 'userspace'),
      'tagStarred', (select t.id from public.tags t where t.system_key = 'starred'),
      'tagPinned', (select t.id from public.tags t where t.system_key = 'pinned')
    ),
    'dirs', (select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) from public.dirs d),
    'memos', (select coalesce(jsonb_agg(to_jsonb(m) - 'body'), '[]'::jsonb) from public.memos m),
    'tags', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.tags t),
    'assets', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) from public.assets a),
    'rels', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from public.rels r)
  );
$$;

-- ---------------------------------------------------------------------------
-- 8. Leaving
-- ---------------------------------------------------------------------------

-- Deletes the caller's own account, and with it, through the owner foreign
-- keys, their whole library. The app removes the account's stored files
-- first, since files cannot be deleted from SQL.
-- SECURITY DEFINER because API roles cannot touch auth.users. It takes no
-- argument on purpose: the only account it can delete is the caller's.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
