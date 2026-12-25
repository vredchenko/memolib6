-- Storage: the files behind asset rows.
--
-- One private bucket. An asset's file is stored under the asset's id, so the
-- object name is `<asset id>` with no folders. The `assets` table stays the
-- source of truth for what exists; Storage only holds the bytes.
-- See docs/decisions/0003-private-assets-without-long-lived-urls.md.

insert into storage.buckets (id, name, public, file_size_limit)
values ('assets', 'assets', false, 52428800); -- 50 MiB, see config.jsonc

-- Stage 1 policy, matching the tables: any signed-in user, nobody else.
create policy assets_bucket_select on storage.objects
  for select to authenticated using (bucket_id = 'assets');
create policy assets_bucket_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'assets');
create policy assets_bucket_update on storage.objects
  for update to authenticated using (bucket_id = 'assets') with check (bucket_id = 'assets');
create policy assets_bucket_delete on storage.objects
  for delete to authenticated using (bucket_id = 'assets');

-- Registers an uploaded file as an asset: the row, its link to the parent
-- folder and, optionally, its attachment to a memo, in one transaction.
--
-- The file must already be in the bucket under `id`. Size and media type are
-- read from what Storage recorded, not taken from the caller.
create function public.create_asset(
  id uuid,
  name text,
  parent uuid,
  memo uuid default null
) returns public.assets
language plpgsql set search_path = '' as $$
declare
  stored jsonb;
  created public.assets;
begin
  select o.metadata into stored
  from storage.objects o
  where o.bucket_id = 'assets' and o.name = create_asset.id::text;
  if not found then
    raise exception 'no uploaded file for asset %', id
      using errcode = 'P0001', detail = 'not_found';
  end if;

  perform internal.assert_dir(parent);
  if memo is not null and not exists (select 1 from public.memos m where m.id = memo) then
    raise exception 'memo % not found', memo using errcode = 'P0001', detail = 'not_found';
  end if;

  insert into public.assets (id, name, ext, size, mime)
  values (
    create_asset.id,
    create_asset.name,
    coalesce(lower(substring(create_asset.name from '\.([A-Za-z0-9]+)$')), ''),
    coalesce((stored ->> 'size')::bigint, 0),
    stored ->> 'mimetype'
  )
  returning * into created;

  insert into public.rels (type, from_id, to_id) values ('contains', parent, created.id);
  if memo is not null then
    insert into public.rels (type, from_id, to_id) values ('attached', created.id, memo);
  end if;
  return created;
end;
$$;

revoke execute on function public.create_asset(uuid, text, uuid, uuid) from public, anon;
grant execute on function public.create_asset(uuid, text, uuid, uuid) to authenticated;
