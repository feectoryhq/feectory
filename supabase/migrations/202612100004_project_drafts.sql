-- Drafts saved to a project: hook lines, scripts and structured slideshows.
-- Assistants write them through the MCP server (service role); the project
-- page shows them and lets their owner rename, delete or undo a replacement.

create table public.project_drafts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('hook', 'script', 'slideshow')),
  title text not null default '' check (char_length(title) <= 120),
  -- Shape depends on kind; validated by the app (libs/mcp/schemas.ts) and versioned.
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) <= 65536),
  body_version smallint not null default 1,
  -- The body before the last replacement, for "Undo".
  previous_body jsonb check (previous_body is null or (jsonb_typeof(previous_body) = 'object' and pg_column_size(previous_body) <= 65536)),
  -- Who wrote it: the app, or an OAuth client (its id and name at the time).
  source text not null default 'app' check (source in ('app', 'mcp')),
  client_id text check (char_length(client_id) <= 200),
  client_name text check (char_length(client_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Only a project of the same owner.
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete cascade
);

create index project_drafts_project on public.project_drafts (project_id, created_at desc);
create index project_drafts_user on public.project_drafts (user_id);

create trigger project_drafts_touch
before update on public.project_drafts
for each row execute function public.touch_updated_at();

-- At most 200 drafts per project. Locking the project row makes the count
-- exact under concurrent inserts.
create function public.project_drafts_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  perform 1 from public.projects p where p.id = new.project_id for update;
  if (select count(*) from public.project_drafts d where d.project_id = new.project_id) >= 200 then
    raise exception 'draft_limit' using errcode = 'P0001', hint = 'A project holds at most 200 drafts.';
  end if;
  return new;
end;
$$;

create trigger project_drafts_limit
before insert on public.project_drafts
for each row execute function public.project_drafts_guard();

-- A new, changed or deleted draft counts as a project update (updated_at),
-- but not as a brief change (brief_rev stays).
create function public.touch_project_from_draft()
returns trigger language plpgsql set search_path = ''
as $$
begin
  update public.projects
  set updated_at = now()
  where id = coalesce(new.project_id, old.project_id);
  return null;
end;
$$;

create trigger project_drafts_touch_project
after insert or update or delete on public.project_drafts
for each row execute function public.touch_project_from_draft();

-- Access ----------------------------------------------------------------------

alter table public.project_drafts enable row level security;
revoke all on public.project_drafts from anon, authenticated;
-- The browser reads, renames and deletes. Bodies change only through the MCP
-- server or project_draft_undo.
grant select, delete on public.project_drafts to authenticated;
grant update (title) on public.project_drafts to authenticated;

create policy "Users manage their drafts"
on public.project_drafts for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Only app sessions, not OAuth clients"
on public.project_drafts as restrictive for all to authenticated
using ((auth.jwt() ->> 'client_id') is null)
with check ((auth.jwt() ->> 'client_id') is null);

revoke all on function public.project_drafts_guard() from public, anon, authenticated;
revoke all on function public.touch_project_from_draft() from public, anon, authenticated;

-- Saving from MCP -------------------------------------------------------------

-- Inserts a draft, or with p_draft replaces the body of an existing draft of
-- the same kind in the same project (keeping the old body for undo). Returns
-- the row, or null when p_draft doesn't match.
create function public._project_draft_save_for(
  p_user uuid, p_project uuid, p_kind text, p_title text, p_body jsonb,
  p_draft uuid default null, p_client_id text default null, p_client_name text default null
)
returns public.project_drafts
language plpgsql
set search_path = ''
as $$
declare
  r public.project_drafts;
begin
  if p_draft is null then
    insert into public.project_drafts (project_id, user_id, kind, title, body, source, client_id, client_name)
    values (p_project, p_user, p_kind, coalesce(p_title, ''), p_body, 'mcp', p_client_id, left(p_client_name, 120))
    returning * into r;
  else
    update public.project_drafts d
    set previous_body = d.body,
        body = p_body,
        title = coalesce(p_title, d.title),
        source = 'mcp',
        client_id = p_client_id,
        client_name = left(p_client_name, 120)
    where d.id = p_draft and d.user_id = p_user and d.project_id = p_project and d.kind = p_kind
    returning * into r;
  end if;
  return r;
end;
$$;

revoke all on function public._project_draft_save_for(uuid, uuid, text, text, jsonb, uuid, text, text) from public, anon, authenticated;
grant execute on function public._project_draft_save_for(uuid, uuid, text, text, jsonb, uuid, text, text) to service_role;

-- Undo ------------------------------------------------------------------------

-- "Undo last change" on the project page. The browser can't update `body`, so
-- this swaps body and previous_body for one of the caller's own drafts, from
-- an app session only. Calling it again re-applies the change.
create function public.project_draft_undo(p_draft uuid)
returns public.project_drafts
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.project_drafts;
begin
  if auth.uid() is null or (auth.jwt() ->> 'client_id') is not null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.project_drafts d
  set body = d.previous_body, previous_body = d.body
  where d.id = p_draft and d.user_id = auth.uid() and d.previous_body is not null
  returning * into r;
  return r;
end;
$$;

revoke all on function public.project_draft_undo(uuid) from public, anon;
grant execute on function public.project_draft_undo(uuid) to authenticated;
