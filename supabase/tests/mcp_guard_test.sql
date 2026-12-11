-- OAuth-client tokens can't reach workspace data through PostgREST, and no
-- table or function was added without the guard. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'one@example.com');
insert into public.projects (id, user_id, name)
values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Launch');
insert into public.subscriptions (user_id, stripe_customer_id, stripe_subscription_id, status)
values ('11111111-1111-1111-1111-111111111111', 'cus_test', 'sub_test', 'active');

-- Every public (and storage) table with RLS and a permissive policy for
-- authenticated users also has a restrictive policy keyed on client_id.
-- `leads` is anon-insertable by design and is the one exception.
select is(
  (select coalesce(array_agg(n.nspname || '.' || c.relname order by c.relname), '{}')
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'storage') and c.relkind = 'r' and c.relrowsecurity
     and exists (
       select 1 from pg_policies p
       where p.schemaname = n.nspname and p.tablename = c.relname and p.permissive = 'PERMISSIVE'
         and ('authenticated' = any (p.roles) or 'public' = any (p.roles)))
     and not exists (
       select 1 from pg_policies p
       where p.schemaname = n.nspname and p.tablename = c.relname and p.permissive = 'RESTRICTIVE'
         and p.qual like '%client_id%' and p.qual like '%IS NULL%')
     and (n.nspname, c.relname) <> ('public', 'leads')),
  '{}'::text[],
  'every table open to authenticated users carries the OAuth-client guard'
);

-- Only these public functions are callable by signed-in users. Trigger
-- functions can't be called directly, so they aren't listed (they revoke
-- execute anyway).
select is(
  (select array_agg(p.proname::text order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prorettype <> 'trigger'::regtype
     and has_function_privilege('authenticated', p.oid, 'execute')),
  array['get_shared_collection', 'project_add_ids', 'project_draft_undo', 'project_remove_ids',
        'project_replace_brief', 'project_set_brief_fields', 'project_set_ref_use'],
  'authenticated can execute only the allow-listed functions'
);

select ok(
  not has_function_privilege('authenticated', 'public.mcp_begin_call(uuid, uuid, text, text, text[], integer[])', 'execute'),
  'only the service role counts MCP calls'
);

-- An app session sees its own project.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.projects), 1, 'an app session reads its projects');
select is((select count(*)::int from public.subscriptions), 1, 'an app session reads its subscription');

-- The same user through an OAuth client sees nothing and can't write.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","client_id":"c-1"}';
select is((select count(*)::int from public.projects), 0, 'an OAuth-client token reads no projects');
select throws_ok(
  $$insert into public.saved_items (item_id) values ('item-1')$$,
  '42501', null, 'an OAuth-client token cannot save items'
);
select is((select count(*)::int from public.mcp_usage), 0, 'an OAuth-client token reads no usage');
select is((select count(*)::int from public.subscriptions), 0, 'an OAuth-client token reads no subscription');
select throws_ok(
  $$select public.project_set_brief_fields('aaaaaaaa-0000-0000-0000-000000000001', '{"goal":"x"}')$$,
  '42501', null, 'project RPCs refuse OAuth-client tokens'
);

-- The access token hook adds the MCP resource to aud for OAuth clients only.
reset role;
update public.mcp_settings set resource_url = 'https://app.example.com/mcp';
select is(
  public.custom_access_token_hook('{"client_id":"c-1","claims":{"aud":"authenticated","sub":"x"}}') -> 'claims' -> 'aud',
  '["authenticated", "https://app.example.com/mcp"]'::jsonb,
  'OAuth tokens get the MCP resource in aud'
);

select * from finish();
rollback;
