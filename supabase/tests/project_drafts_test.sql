-- Project drafts: owner-only, capped per project, replaced with undo, and
-- bodies only change through the MCP core or undo.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'one@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'two@example.com');
insert into public.projects (id, user_id, name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Mine'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Theirs');

-- As the MCP server: save, then replace.
create temp table d as
select * from public._project_draft_save_for(
  '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
  'hook', 'Openers', '{"hooks":[{"text":"v1"}]}', null, 'c-1', 'Claude');
grant select on d to authenticated;
select is((select source from d), 'mcp', 'MCP drafts are marked as such');

select is(
  (public._project_draft_save_for(
    '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
    'hook', null, '{"hooks":[{"text":"v2"}]}', (select id from d), 'c-1', 'Claude')).previous_body,
  '{"hooks":[{"text":"v1"}]}'::jsonb,
  'replacing keeps the old body'
);

select is(
  (public._project_draft_save_for(
    '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
    'script', null, '{}', (select id from d), 'c-1', 'Claude')).id,
  null,
  'a draft of another kind is not replaced'
);

select throws_ok(
  $$insert into public.project_drafts (project_id, user_id, kind, body)
    values ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'hook', '{}')$$,
  '23503', null, 'a draft cannot point at another user''s project'
);

select is((select brief_rev from public.projects where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'saving drafts is not a brief change');

-- As the browser.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is((select count(*)::int from public.project_drafts), 1, 'the owner sees the draft');
select throws_ok(
  $$update public.project_drafts set body = '{}'$$,
  '42501', null, 'the browser cannot rewrite a body'
);
select lives_ok($$update public.project_drafts set title = 'Renamed'$$, 'the browser can rename');

select is(
  (public.project_draft_undo((select id from d))).body,
  '{"hooks":[{"text":"v1"}]}'::jsonb,
  'undo restores the previous body'
);

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.project_drafts), 0, 'other users see nothing');

-- The cap.
reset role;
insert into public.project_drafts (project_id, user_id, kind, body)
select 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'hook', '{}'
from generate_series(1, 199);
select throws_ok(
  $$insert into public.project_drafts (project_id, user_id, kind, body)
    values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'hook', '{}')$$,
  'P0001', 'draft_limit', 'a project holds at most 200 drafts'
);

select * from finish();
rollback;
