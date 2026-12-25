-- Operations that touch more than one row, as functions so each runs in a
-- single transaction. Single-row reads and writes (rename a folder, edit a
-- memo body, add or remove a tag) go through the generated REST interface.
--
-- Every function here runs with the caller's rights, so the table policies
-- and the system-row guard apply to it exactly as they do to direct writes.
--
-- Errors are raised with SQLSTATE P0001, a readable message, and a stable
-- code in DETAIL: not_found, cascade_blocked, system_immutable,
-- cycle_detected. cascade_blocked lists the blocking ids in HINT.

-- Helpers live in a schema the API does not expose.
create schema internal;
grant usage on schema internal to authenticated;

-- One row per content row, across all four tables.
create view internal.content with (security_invoker = true) as
  select id, kind, system, deleted_at from public.dirs
  union all
  select id, kind, system, deleted_at from public.memos
  union all
  select id, kind, system, deleted_at from public.tags
  union all
  select id, kind, system, deleted_at from public.assets;

grant select on internal.content to authenticated;

-- Everything that goes with the given entities when they are trashed or
-- deleted: the entities themselves, whatever a folder contains at any depth,
-- and the assets attached to any memo in that set.
create function internal.closure(roots uuid[])
returns table (id uuid, kind public.entity_kind)
language sql stable set search_path = '' as $$
  with recursive tree as (
    select e.id, e.kind
    from public.entities e
    where e.id = any (roots)
    union
    select r.to_id, r.to_kind
    from public.rels r
    join tree t on r.from_id = t.id
    where r.type = 'contains'
  )
  select t.id, t.kind from tree t
  union
  select r.from_id, r.from_kind
  from public.rels r
  join tree t on r.to_id = t.id
  where r.type = 'attached' and t.kind = 'memo';
$$;

-- Raises cascade_blocked if any of the ids is a system row.
create function internal.assert_no_system(ids uuid[]) returns void
language plpgsql stable set search_path = '' as $$
declare
  blockers uuid[];
begin
  select array_agg(c.id order by c.id) into blockers
  from internal.content c
  where c.id = any (ids) and c.system;
  if blockers is not null then
    raise exception 'blocked by % system item(s)', cardinality(blockers)
      using errcode = 'P0001', detail = 'cascade_blocked',
            hint = array_to_string(blockers, ',');
  end if;
end;
$$;

create function internal.assert_dir(dir_id uuid) returns void
language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from public.dirs d where d.id = dir_id) then
    raise exception 'folder % not found', dir_id
      using errcode = 'P0001', detail = 'not_found';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Read
-- ---------------------------------------------------------------------------

-- The whole library in one call. Memo bodies are left out; the app loads a
-- body when the memo is opened. One call also avoids the REST row limit.
create function public.hydrate() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'dirs', (select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) from public.dirs d),
    'memos', (select coalesce(jsonb_agg(to_jsonb(m) - 'body'), '[]'::jsonb) from public.memos m),
    'tags', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.tags t),
    'assets', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) from public.assets a),
    'rels', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from public.rels r)
  );
$$;

-- ---------------------------------------------------------------------------
-- Create
-- ---------------------------------------------------------------------------
-- A new folder or memo and its link to the parent folder are written
-- together. `id` may be supplied so the app can create optimistically.

create function public.create_dir(
  title text,
  parent uuid default null,
  id uuid default null,
  sort_order integer default 0
) returns public.dirs
language plpgsql set search_path = '' as $$
declare
  created public.dirs;
begin
  if parent is not null then
    perform internal.assert_dir(parent);
  end if;
  insert into public.dirs (id, title, sort_order)
  values (coalesce(create_dir.id, gen_random_uuid()), create_dir.title, create_dir.sort_order)
  returning * into created;
  if parent is not null then
    insert into public.rels (type, from_id, to_id) values ('contains', parent, created.id);
  end if;
  return created;
end;
$$;

create function public.create_memo(
  title text,
  parent uuid,
  body text default '',
  id uuid default null
) returns public.memos
language plpgsql set search_path = '' as $$
declare
  created public.memos;
begin
  perform internal.assert_dir(parent);
  insert into public.memos (id, title, body)
  values (coalesce(create_memo.id, gen_random_uuid()), create_memo.title, create_memo.body)
  returning * into created;
  insert into public.rels (type, from_id, to_id) values ('contains', parent, created.id);
  return created;
end;
$$;

-- ---------------------------------------------------------------------------
-- Move
-- ---------------------------------------------------------------------------

-- Moves a folder, memo or asset into another folder. The cycle check and the
-- one-parent rule are enforced by the rels table itself.
create function public.move_entity(id uuid, new_parent uuid) returns public.rels
language plpgsql set search_path = '' as $$
declare
  moved public.rels;
begin
  if not exists (
    select 1 from public.entities e
    where e.id = move_entity.id and e.kind in ('dir', 'memo', 'asset')
  ) then
    raise exception 'item % not found', id using errcode = 'P0001', detail = 'not_found';
  end if;
  perform internal.assert_dir(new_parent);

  update public.rels r
  set from_id = new_parent
  where r.type = 'contains' and r.to_id = move_entity.id
  returning * into moved;

  if not found then
    insert into public.rels (type, from_id, to_id)
    values ('contains', new_parent, move_entity.id)
    returning * into moved;
  end if;
  return moved;
end;
$$;

-- ---------------------------------------------------------------------------
-- Trash and delete
-- ---------------------------------------------------------------------------

-- Moves an item to the Trash. A folder takes its contents with it; a memo
-- takes its attachments. Rels are kept. Returns the ids that were trashed.
create function public.trash(id uuid) returns uuid[]
language plpgsql set search_path = '' as $$
declare
  ids uuid[];
  stamp timestamptz := now();
begin
  select array_agg(c.id) into ids from internal.closure(array[trash.id]) c;
  if ids is null then
    raise exception 'item % not found', id using errcode = 'P0001', detail = 'not_found';
  end if;
  perform internal.assert_no_system(ids);

  -- Items already in the Trash keep their original timestamp.
  update public.dirs d set deleted_at = stamp where d.id = any (ids) and d.deleted_at is null;
  update public.memos m set deleted_at = stamp where m.id = any (ids) and m.deleted_at is null;
  update public.tags t set deleted_at = stamp where t.id = any (ids) and t.deleted_at is null;
  update public.assets a set deleted_at = stamp where a.id = any (ids) and a.deleted_at is null;
  return ids;
end;
$$;

-- Deletes the given items and everything that goes with them.
create function internal.purge(roots uuid[]) returns uuid[]
language plpgsql set search_path = '' as $$
declare
  ids uuid[];
begin
  select array_agg(c.id) into ids from internal.closure(roots) c;
  if ids is null then
    return '{}';
  end if;
  perform internal.assert_no_system(ids);

  -- Rels go with the rows, through the entity registry.
  delete from public.assets a where a.id = any (ids);
  delete from public.memos m where m.id = any (ids);
  delete from public.dirs d where d.id = any (ids);
  delete from public.tags t where t.id = any (ids);
  return ids;
end;
$$;

-- Deletes an item for good, whether or not it is in the Trash. Returns the
-- ids that were deleted, so the caller can remove the stored files of any
-- assets among them.
create function public.delete_permanently(id uuid) returns uuid[]
language plpgsql set search_path = '' as $$
declare
  ids uuid[];
begin
  ids := internal.purge(array[delete_permanently.id]);
  if cardinality(ids) = 0 then
    raise exception 'item % not found', id using errcode = 'P0001', detail = 'not_found';
  end if;
  return ids;
end;
$$;

-- Deletes everything in the Trash. Returns the ids that were deleted.
create function public.empty_trash() returns uuid[]
language sql set search_path = '' as $$
  select internal.purge(
    coalesce((select array_agg(c.id) from internal.content c where c.deleted_at is not null), '{}')
  );
$$;

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema internal from public, anon;
grant execute on all functions in schema internal to authenticated;

revoke execute on function
  public.hydrate(),
  public.create_dir(text, uuid, uuid, integer),
  public.create_memo(text, uuid, text, uuid),
  public.move_entity(uuid, uuid),
  public.trash(uuid),
  public.delete_permanently(uuid),
  public.empty_trash()
from public, anon;

grant execute on function
  public.hydrate(),
  public.create_dir(text, uuid, uuid, integer),
  public.create_memo(text, uuid, text, uuid),
  public.move_entity(uuid, uuid),
  public.trash(uuid),
  public.delete_permanently(uuid),
  public.empty_trash()
to authenticated;
