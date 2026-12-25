-- Stored files that no asset row points at.
--
-- Deleting an asset for good is two steps: the rows in a transaction, then
-- the files through the Storage API, because Storage does not allow deleting
-- files from SQL. If the second step fails, or an upload is never
-- registered, a file is left behind. The web app asks for these after
-- loading the library and removes them.
--
-- `older_than` keeps the sweep away from an upload that is in flight: its
-- file exists for a moment before create_asset() registers it.
create function public.orphaned_asset_files(older_than interval default '1 hour')
returns setof text
language sql stable set search_path = '' as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'assets'
    and o.created_at < now() - older_than
    and not exists (select 1 from public.assets a where a.id::text = o.name);
$$;

revoke execute on function public.orphaned_asset_files(interval) from public, anon;
grant execute on function public.orphaned_asset_files(interval) to authenticated;
