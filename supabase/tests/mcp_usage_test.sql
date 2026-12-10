-- mcp_begin_call: session check, per-user daily limits across clients, and
-- all-or-nothing counting for calls that use more than one class.
--
-- The race between two clients is prevented by the per-user advisory lock;
-- a single transaction can't race itself, so this checks the arithmetic the
-- lock protects (limits summed across clients). Run two psql sessions calling
-- mcp_begin_call at limit - 1 to see the lock serialise them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'one@example.com');
insert into auth.sessions (id, user_id) values
  ('55555555-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111');

create temp table r as
select * from public.mcp_begin_call('11111111-1111-1111-1111-111111111111', '55555555-0000-0000-0000-000000000099', 'c-1', 'get_item', array['detail'], array[2]);
select is((select session_active from r), false, 'an unknown session is not active');
select is((select count(*)::int from public.mcp_usage), 0, 'nothing is counted for a dead session');
drop table r;

create temp table r as
select * from public.mcp_begin_call('11111111-1111-1111-1111-111111111111', '55555555-0000-0000-0000-000000000001', 'c-1', 'get_item', array['detail'], array[2]);
select is((select allowed from r), true, 'the first call is allowed');
select is((select used from r), array[1], 'and counted');
drop table r;

-- A second client shares the same daily limit.
create temp table r as
select * from public.mcp_begin_call('11111111-1111-1111-1111-111111111111', '55555555-0000-0000-0000-000000000001', 'c-2', 'get_item', array['detail'], array[2]);
select is((select used from r), array[2], 'limits add up across clients');
drop table r;

create temp table r as
select * from public.mcp_begin_call('11111111-1111-1111-1111-111111111111', '55555555-0000-0000-0000-000000000001', 'c-1', 'get_item', array['detail'], array[2]);
select is((select allowed from r), false, 'the third call is over the limit');
select is((select denied_class from r), 'detail', 'and names the class');
drop table r;

-- All or nothing: media has room but detail doesn't, so media isn't counted.
create temp table r as
select * from public.mcp_begin_call('11111111-1111-1111-1111-111111111111', '55555555-0000-0000-0000-000000000001', 'c-1', 'get_item', array['media', 'detail'], array[10, 2]);
select is((select allowed from r), false, 'a multi-class call fails when any class is full');
select is(
  (select coalesce(sum(count), 0)::int from public.mcp_usage where class = 'media'), 0,
  'and counts nothing'
);
drop table r;

select throws_ok(
  $$select * from public.mcp_begin_call('11111111-1111-1111-1111-111111111111', '55555555-0000-0000-0000-000000000001', 'c-1', 'x', array['detail', 'detail'], array[1, 1])$$,
  '22023', null, 'duplicate classes are rejected'
);

select * from finish();
rollback;
