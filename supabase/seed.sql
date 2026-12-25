-- Demo content, loaded by `supabase db reset` after the migrations, and by
-- the quick-start stack into a new database.
-- Synthetic only: nothing here comes from a real library.
--
-- The demo library is given to the oldest account. If there is no account
-- yet, which is the case after `supabase db reset`, a development account is
-- created first:
--
--     owner@example.com / local-dev-password
--
-- That is a known password. This file is for local development; do not load
-- it into a database that anything else can reach.

do $$
declare
  dev_id uuid := 'eeeeeeee-0000-4000-8000-000000000001';
begin
  if exists (select 1 from auth.users) then
    return;
  end if;
  -- The columns Auth expects to be non-null are given empty strings.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', dev_id, 'authenticated', 'authenticated',
    'owner@example.com', extensions.crypt('local-dev-password', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
    '', '', '', ''
  );
  insert into auth.identities (
    id, user_id, provider, provider_id, identity_data, created_at, updated_at, last_sign_in_at
  ) values (
    gen_random_uuid(), dev_id, 'email', dev_id::text,
    jsonb_build_object('sub', dev_id::text, 'email', 'owner@example.com', 'email_verified', true),
    now(), now(), now()
  );
end;
$$;

-- Act as the oldest account for the rest of this file, so that new rows get
-- it as their owner, exactly as they would through the API.
select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users order by created_at, id limit 1),
    'role', 'authenticated'
  )::text,
  false
);

-- Folders, under the system userspace folder.
insert into public.dirs (id, title, sort_order) values
  ('d0000000-0000-4000-8000-000000000001', 'Projects', 0),
  ('d0000000-0000-4000-8000-000000000002', 'Reading', 1),
  ('d0000000-0000-4000-8000-000000000003', 'Recipes', 2),
  ('d0000000-0000-4000-8000-000000000004', 'Garden shed', 0),
  ('d0000000-0000-4000-8000-000000000005', 'Home network', 1);

insert into public.rels (type, from_id, to_id) values
  ('contains', (select id from public.dirs where system_key = 'userspace' and owner_id = auth.uid()), 'd0000000-0000-4000-8000-000000000001'),
  ('contains', (select id from public.dirs where system_key = 'userspace' and owner_id = auth.uid()), 'd0000000-0000-4000-8000-000000000002'),
  ('contains', (select id from public.dirs where system_key = 'userspace' and owner_id = auth.uid()), 'd0000000-0000-4000-8000-000000000003'),
  ('contains', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000004'),
  ('contains', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000005');

-- Tags.
insert into public.tags (id, name, color, description) values
  ('70000000-0000-4000-8000-000000000001', 'todo', '{"l": 0.94, "c": 0.04, "h": 25}', 'Needs doing'),
  ('70000000-0000-4000-8000-000000000002', 'reference', '{"l": 0.94, "c": 0.04, "h": 150}', 'Worth keeping to look up'),
  ('70000000-0000-4000-8000-000000000003', 'idea', '{"l": 0.94, "c": 0.04, "h": 300}', ''),
  ('70000000-0000-4000-8000-000000000004', 'howto', '{"l": 0.94, "c": 0.04, "h": 200}', '');

-- Memos.
insert into public.memos (id, title, body) values
  ('a0000000-0000-4000-8000-000000000001', 'Welcome to memolib6',
   E'# Welcome\n\nThis is demo content. Memos are **Markdown**, filed in folders and labelled with tags.\n\n- Star or pin a memo from its toolbar\n- Drag memos between folders\n- Deleted items go to the Trash first\n'),
  ('a0000000-0000-4000-8000-000000000002', 'Shed: materials list',
   E'## Materials\n\n| Item | Qty |\n|---|---|\n| 47x100 treated timber, 3.6 m | 14 |\n| OSB 18 mm | 6 |\n| Roofing felt, 10 m roll | 2 |\n\nCheck the delivery charge before ordering.\n'),
  ('a0000000-0000-4000-8000-000000000003', 'Shed: base options',
   E'Three ways to do the base:\n\n1. Concrete slab\n2. Paving slabs on sand\n3. Timber frame on ground screws\n\nGround screws need no digging and can come out again.\n'),
  ('a0000000-0000-4000-8000-000000000004', 'Router settings',
   E'```\nLAN      192.0.2.0/24\nDHCP     192.0.2.100 - 192.0.2.199\nDNS      192.0.2.1\n```\n\nReserved addresses are listed in the DHCP memo.\n'),
  ('a0000000-0000-4000-8000-000000000005', 'Backups: what runs when',
   E'- Nightly: documents to the NAS\n- Weekly: NAS to the external disk\n- Monthly: test a restore\n\n> A backup that has never been restored is a hope, not a backup.\n'),
  ('a0000000-0000-4000-8000-000000000006', 'Books to read',
   E'- [ ] A book about Postgres internals\n- [ ] Something that is not about computers\n- [x] The one everybody recommended\n'),
  ('a0000000-0000-4000-8000-000000000007', 'Notes: designing data-heavy applications',
   E'## Chapter 1\n\nReliability, scalability, maintainability. The three are in tension more often than the chapter admits.\n\n## Chapter 2\n\nData models shape how we think about the problem.\n'),
  ('a0000000-0000-4000-8000-000000000008', 'Flatbread',
   E'**Makes 6**\n\n- 300 g plain flour\n- 200 g yoghurt\n- 1 tsp baking powder\n- salt\n\nMix, rest 20 minutes, roll thin, cook in a dry pan until blistered.\n'),
  ('a0000000-0000-4000-8000-000000000009', 'Tomato sauce base',
   E'Onion, garlic, tinned tomatoes, a little sugar, 40 minutes on low. Freezes well in portions.\n'),
  ('a0000000-0000-4000-8000-00000000000a', 'Idea: label the freezer',
   E'Every box gets a date and a name. Nothing unlabelled goes in.\n'),
  ('a0000000-0000-4000-8000-00000000000b', 'How to reset the smart plug',
   E'1. Hold the button for 10 seconds until the light blinks fast\n2. Join its temporary Wi-Fi network\n3. Re-enter the home network details\n'),
  ('a0000000-0000-4000-8000-00000000000c', 'Loose thoughts',
   E'A memo that lives directly in the top level, outside any project folder.\n');

insert into public.rels (type, from_id, to_id) values
  ('contains', (select id from public.dirs where system_key = 'userspace' and owner_id = auth.uid()), 'a0000000-0000-4000-8000-000000000001'),
  ('contains', 'd0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002'),
  ('contains', 'd0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000003'),
  ('contains', 'd0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000004'),
  ('contains', 'd0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000005'),
  ('contains', 'd0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000006'),
  ('contains', 'd0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000007'),
  ('contains', 'd0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000008'),
  ('contains', 'd0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000009'),
  ('contains', 'd0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-00000000000a'),
  ('contains', 'd0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-00000000000b'),
  ('contains', (select id from public.dirs where system_key = 'userspace' and owner_id = auth.uid()), 'a0000000-0000-4000-8000-00000000000c');

-- Tagging, including the system pinned and starred tags.
insert into public.rels (type, from_id, to_id) values
  ('tagged_as', 'a0000000-0000-4000-8000-000000000001', (select id from public.tags where system_key = 'pinned' and owner_id = auth.uid())),
  ('tagged_as', 'a0000000-0000-4000-8000-000000000005', (select id from public.tags where system_key = 'starred' and owner_id = auth.uid())),
  ('tagged_as', 'a0000000-0000-4000-8000-000000000008', (select id from public.tags where system_key = 'starred' and owner_id = auth.uid())),
  ('tagged_as', 'a0000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001'),
  ('tagged_as', 'a0000000-0000-4000-8000-000000000006', '70000000-0000-4000-8000-000000000001'),
  ('tagged_as', 'a0000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002'),
  ('tagged_as', 'a0000000-0000-4000-8000-000000000007', '70000000-0000-4000-8000-000000000002'),
  ('tagged_as', 'a0000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-000000000003'),
  ('tagged_as', 'a0000000-0000-4000-8000-00000000000b', '70000000-0000-4000-8000-000000000004'),
  ('tagged_as', 'a0000000-0000-4000-8000-000000000008', '70000000-0000-4000-8000-000000000004'),
  ('tagged_as', 'd0000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000002');

-- One memo already in the Trash.
update public.memos set deleted_at = now() where id = 'a0000000-0000-4000-8000-00000000000a';

-- Stop acting as that account.
select set_config('request.jwt.claims', '', false);
