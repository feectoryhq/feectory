-- Per-user MCP call counters: daily quotas for the MCP server, and "last used
-- / calls today" for Settings → Connections. Written only by the MCP server
-- (service role) through mcp_begin_call; users can read their own rows.

create table public.mcp_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null default '' check (char_length(client_id) <= 200),
  class text not null check (class in ('read', 'detail', 'media', 'write')),
  day date not null default (now() at time zone 'utc')::date,
  count integer not null default 0 check (count >= 0),
  last_tool text check (char_length(last_tool) <= 64),
  last_used_at timestamptz not null default now(),
  primary key (user_id, class, day, client_id)
);

create index mcp_usage_user_day on public.mcp_usage (user_id, day desc);

alter table public.mcp_usage enable row level security;
revoke all on public.mcp_usage from anon, authenticated;
grant select on public.mcp_usage to authenticated;

create policy "Users read their MCP usage"
on public.mcp_usage for select to authenticated
using (auth.uid() = user_id);

create policy "Only app sessions, not OAuth clients"
on public.mcp_usage as restrictive for all to authenticated
using ((auth.jwt() ->> 'client_id') is null)
with check ((auth.jwt() ->> 'client_id') is null);

-- One round trip per tool call: is the OAuth session still alive, and is there
-- quota left in every class the call needs (e.g. get_item with media counts as
-- both "detail" and "media")? All or nothing: when any class is over its limit,
-- nothing is counted.
--
-- Limits are per user across all of their clients. A transaction-level
-- advisory lock on the user serialises that user's concurrent calls, so two
-- clients can't both read "limit - 1" and both pass. Rows are kept per client
-- only so Settings can show usage per connection.
create function public.mcp_begin_call(
  p_user uuid,
  p_session uuid,
  p_client text,
  p_tool text,
  p_classes text[],
  p_daily_limits int[]
)
returns table (session_active boolean, allowed boolean, denied_class text, used int[], resets_at timestamptz)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_reset timestamptz := (v_day + 1)::timestamp at time zone 'utc';
  v_used int[] := '{}';
  v_count int;
  i int;
begin
  if p_user is null
     or p_classes is null or cardinality(p_classes) not between 1 and 4
     or p_daily_limits is null or cardinality(p_daily_limits) <> cardinality(p_classes)
     or (select count(distinct c) from unnest(p_classes) c) <> cardinality(p_classes)
     or exists (select 1 from unnest(p_classes) c where c is null or c not in ('read', 'detail', 'media', 'write'))
     or exists (select 1 from unnest(p_daily_limits) l where l is null or l < 0) then
    raise exception 'mcp_begin_call: invalid arguments' using errcode = '22023';
  end if;

  if p_session is null or not exists (
    select 1 from auth.sessions s where s.id = p_session and s.user_id = p_user
  ) then
    return query select false, false, null::text, null::int[], v_reset;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('mcp_usage:' || p_user::text, 0));

  for i in 1 .. cardinality(p_classes) loop
    select coalesce(sum(u.count), 0)::int into v_count
    from public.mcp_usage u
    where u.user_id = p_user and u.class = p_classes[i] and u.day = v_day;
    v_used := v_used || v_count;
  end loop;

  for i in 1 .. cardinality(p_classes) loop
    if p_daily_limits[i] > 0 and v_used[i] >= p_daily_limits[i] then
      return query select true, false, p_classes[i], v_used, v_reset;
      return;
    end if;
  end loop;

  insert into public.mcp_usage as u (user_id, client_id, class, day, count, last_tool, last_used_at)
  select p_user, coalesce(p_client, ''), c, v_day, 1, left(p_tool, 64), now()
  from unnest(p_classes) c
  on conflict (user_id, class, day, client_id)
  do update set count = u.count + 1, last_tool = excluded.last_tool, last_used_at = now();

  return query select true, true, null::text, (select array_agg(x + 1 order by n) from unnest(v_used) with ordinality t(x, n)), v_reset;
end;
$$;

revoke all on function public.mcp_begin_call(uuid, uuid, text, text, text[], int[]) from public, anon, authenticated;
grant execute on function public.mcp_begin_call(uuid, uuid, text, text, text[], int[]) to service_role;

-- Drops counters older than 90 days. Schedule it daily (e.g. with pg_cron:
-- select cron.schedule('mcp-usage-prune', '17 3 * * *', 'select public.mcp_usage_prune()');).
create function public.mcp_usage_prune()
returns integer
language sql security definer
set search_path = ''
as $$
  with gone as (
    delete from public.mcp_usage where day < (now() at time zone 'utc')::date - 90 returning 1
  )
  select count(*)::int from gone;
$$;

revoke all on function public.mcp_usage_prune() from public, anon, authenticated;
grant execute on function public.mcp_usage_prune() to service_role;
