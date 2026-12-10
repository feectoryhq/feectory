-- Field-level project updates: merges instead of overwrites, stale brief edits
-- are detected, and the cores are only for the service role.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'one@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'two@example.com');
insert into public.projects (id, user_id, name, brief, ref_ids)
values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Launch',
        '{"goal":"Grow","cta":"Install"}', array['item-1']);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- An "assistant" merge (no expected rev) keeps fields it didn't send.
select is(
  public.project_set_brief_fields('aaaaaaaa-0000-0000-0000-000000000001', '{"audience":"Students"}') -> 'brief',
  '{"goal":"Grow","cta":"Install","audience":"Students"}'::jsonb,
  'merging brief fields keeps the others'
);
select is((select brief_rev from public.projects), 1, 'a brief change bumps brief_rev');

-- A browser edit made against rev 0 is now stale.
select is(
  public.project_set_brief_fields('aaaaaaaa-0000-0000-0000-000000000001', '{"goal":"Retain"}', 0) ->> 'conflict',
  'true',
  'a stale expected rev is a conflict'
);
select is((select brief ->> 'goal' from public.projects), 'Grow', 'and nothing is written');
select is(
  public.project_set_brief_fields('aaaaaaaa-0000-0000-0000-000000000001', '{"goal":"Retain"}', 1) ->> 'brief_rev',
  '2',
  'the current rev saves'
);

select throws_ok(
  $$select public.project_set_brief_fields('aaaaaaaa-0000-0000-0000-000000000001', '{"evil":"x"}')$$,
  '22023', null, 'unknown brief keys are rejected'
);

-- References: add is idempotent, keeps order, labels new ones.
select is(
  public.project_add_ids('aaaaaaaa-0000-0000-0000-000000000001', 'ref_ids', array['item-1', 'item-2', 'item-2'], false, 'Tone') -> 'added',
  '["item-2"]'::jsonb,
  'only new references are added, once'
);
select is((select ref_ids from public.projects), array['item-1', 'item-2'], 'appended in order');
select is((select ref_uses ->> 'item-2' from public.projects), 'Tone', 'new references get the label');
select is((select brief_rev from public.projects), 2, 'adding references is not a brief change');

select lives_ok(
  $$select public.project_remove_ids('aaaaaaaa-0000-0000-0000-000000000001', 'ref_ids', array['item-2'])$$,
  'removing a reference works'
);
select is((select ref_uses ? 'item-2' from public.projects), false, 'and drops its label');

-- Another user's project is "not found".
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is(
  public.project_add_ids('aaaaaaaa-0000-0000-0000-000000000001', 'hook_ids', array['h-1']) ->> 'found',
  'false',
  'other users'' projects are not found'
);

select ok(
  not has_function_privilege('authenticated', 'public._project_add_ids_for(uuid, uuid, text, text[], boolean, text)', 'execute'),
  'the core functions are not callable by signed-in users'
);

select * from finish();
rollback;
