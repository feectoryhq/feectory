-- Field-level project updates, so the dashboard and MCP never overwrite each
-- other's changes. Before this, the browser wrote whole `brief` objects and
-- whole reference arrays from its in-memory copy, which silently dropped
-- anything an assistant had saved in the meantime.
--
-- Each operation has two forms:
--   _project_…_for(p_user, …)  the core, filtered by p_user. Only the service
--                              role (the MCP server) may call it directly.
--   project_…(…)               a wrapper for the browser. It takes the user
--                              from the session and refuses OAuth-client tokens.

-- Bumped only by brief changes, so a stale brief edit is detected (adding a
-- draft or a reference doesn't count as a conflict).
alter table public.projects add column brief_rev integer not null default 0;

-- Drafts (next migration) belong to a project of the same owner.
alter table public.projects add constraint projects_id_user_key unique (id, user_id);

-- Brief keys the app knows; values are light markdown strings.
create function public._project_check_brief(p_fields jsonb)
returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if p_fields is null or jsonb_typeof(p_fields) <> 'object' then
    raise exception 'brief must be an object' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_each(p_fields) e
    where e.key not in ('goal', 'audience', 'hookAngle', 'cta', 'deliverables')
       or jsonb_typeof(e.value) <> 'string'
       or char_length(e.value #>> '{}') > 4000
  ) then
    raise exception 'unknown brief field or value' using errcode = '22023';
  end if;
end;
$$;

-- Brief ---------------------------------------------------------------------

-- Merges the given brief keys. With p_expected_rev, nothing is written when the
-- brief changed since the caller loaded it; the current brief comes back with
-- conflict = true instead.
create function public._project_set_brief_fields_for(
  p_user uuid, p_project uuid, p_fields jsonb, p_expected_rev integer default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_brief jsonb;
  v_rev integer;
begin
  perform public._project_check_brief(p_fields);
  select p.brief, p.brief_rev into v_brief, v_rev
  from public.projects p where p.id = p_project and p.user_id = p_user
  for update;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  if p_expected_rev is not null and p_expected_rev <> v_rev then
    return jsonb_build_object('found', true, 'conflict', true, 'brief', v_brief, 'brief_rev', v_rev);
  end if;
  update public.projects p
  set brief = p.brief || p_fields, brief_rev = p.brief_rev + 1
  where p.id = p_project and p.user_id = p_user
  returning p.brief, p.brief_rev into v_brief, v_rev;
  return jsonb_build_object('found', true, 'conflict', false, 'brief', v_brief, 'brief_rev', v_rev);
end;
$$;

-- Replaces the whole brief (MCP `update_project_brief` with mode "replace").
create function public._project_replace_brief_for(
  p_user uuid, p_project uuid, p_brief jsonb, p_expected_rev integer default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_brief jsonb;
  v_rev integer;
begin
  perform public._project_check_brief(p_brief);
  select p.brief, p.brief_rev into v_brief, v_rev
  from public.projects p where p.id = p_project and p.user_id = p_user
  for update;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  if p_expected_rev is not null and p_expected_rev <> v_rev then
    return jsonb_build_object('found', true, 'conflict', true, 'brief', v_brief, 'brief_rev', v_rev);
  end if;
  update public.projects p
  set brief = p_brief, brief_rev = p.brief_rev + 1
  where p.id = p_project and p.user_id = p_user
  returning p.brief, p.brief_rev into v_brief, v_rev;
  return jsonb_build_object('found', true, 'conflict', false, 'brief', v_brief, 'brief_rev', v_rev);
end;
$$;

-- References, hooks and slideshows ------------------------------------------

-- Adds ids to ref_ids, hook_ids or slideshow_ids, skipping ones already there
-- and keeping the 200-per-array cap. With p_use (ref_ids only), labels the
-- newly added references. Returns the ids added and those over the cap.
create function public._project_add_ids_for(
  p_user uuid, p_project uuid, p_field text, p_ids text[],
  p_prepend boolean default false, p_use text default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_current text[];
  v_uses jsonb;
  v_added text[] := '{}';
  v_skipped text[] := '{}';
  v_id text;
begin
  if p_field not in ('ref_ids', 'hook_ids', 'slideshow_ids') then
    raise exception 'unknown project list %', p_field using errcode = '22023';
  end if;
  if p_use is not null and (p_field <> 'ref_ids' or p_use not in ('Opener', 'Tone', 'Structure', 'Pacing', 'Format', 'CTA', 'Visuals')) then
    raise exception 'invalid reference use' using errcode = '22023';
  end if;
  if p_ids is null or cardinality(p_ids) > 200 then
    raise exception 'too many ids' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_ids) x where x is null) then
    raise exception 'null id' using errcode = '22023';
  end if;

  select case p_field when 'ref_ids' then p.ref_ids when 'hook_ids' then p.hook_ids else p.slideshow_ids end, p.ref_uses
  into v_current, v_uses
  from public.projects p where p.id = p_project and p.user_id = p_user
  for update;
  if not found then
    return jsonb_build_object('found', false);
  end if;

  foreach v_id in array p_ids loop
    if v_id is null or char_length(v_id) not between 1 and 200 then
      raise exception 'invalid id' using errcode = '22023';
    end if;
    continue when v_id = any(v_current) or v_id = any(v_added);
    if cardinality(v_current) + cardinality(v_added) >= 200 then
      v_skipped := v_skipped || v_id;
    else
      v_added := v_added || v_id;
    end if;
  end loop;

  if cardinality(v_added) > 0 then
    update public.projects p set
      ref_ids = case when p_field = 'ref_ids' then (case when p_prepend then v_added || p.ref_ids else p.ref_ids || v_added end) else p.ref_ids end,
      hook_ids = case when p_field = 'hook_ids' then (case when p_prepend then v_added || p.hook_ids else p.hook_ids || v_added end) else p.hook_ids end,
      slideshow_ids = case when p_field = 'slideshow_ids' then (case when p_prepend then v_added || p.slideshow_ids else p.slideshow_ids || v_added end) else p.slideshow_ids end,
      ref_uses = case when p_use is not null
        then p.ref_uses || (select jsonb_object_agg(a, p_use) from unnest(v_added) a)
        else p.ref_uses end
    where p.id = p_project and p.user_id = p_user;
  end if;

  return jsonb_build_object('found', true, 'added', to_jsonb(v_added), 'skipped', to_jsonb(v_skipped));
end;
$$;

-- Removes ids from one list; for references, their labels go too.
create function public._project_remove_ids_for(
  p_user uuid, p_project uuid, p_field text, p_ids text[]
)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if p_field not in ('ref_ids', 'hook_ids', 'slideshow_ids') then
    raise exception 'unknown project list %', p_field using errcode = '22023';
  end if;
  if p_ids is null or cardinality(p_ids) > 200 then
    raise exception 'too many ids' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_ids) x where x is null) then
    raise exception 'null id' using errcode = '22023';
  end if;
  update public.projects p set
    ref_ids = case when p_field = 'ref_ids' then array(select x from unnest(p.ref_ids) with ordinality t(x, n) where x <> all(p_ids) order by n) else p.ref_ids end,
    hook_ids = case when p_field = 'hook_ids' then array(select x from unnest(p.hook_ids) with ordinality t(x, n) where x <> all(p_ids) order by n) else p.hook_ids end,
    slideshow_ids = case when p_field = 'slideshow_ids' then array(select x from unnest(p.slideshow_ids) with ordinality t(x, n) where x <> all(p_ids) order by n) else p.slideshow_ids end,
    ref_uses = case when p_field = 'ref_ids' then p.ref_uses - p_ids else p.ref_uses end
  where p.id = p_project and p.user_id = p_user;
  return jsonb_build_object('found', found);
end;
$$;

-- Sets or clears ("") one reference's label.
create function public._project_set_ref_use_for(
  p_user uuid, p_project uuid, p_item_id text, p_use text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if p_use is null or p_use not in ('', 'Opener', 'Tone', 'Structure', 'Pacing', 'Format', 'CTA', 'Visuals') then
    raise exception 'invalid reference use' using errcode = '22023';
  end if;
  if p_item_id is null or char_length(p_item_id) not between 1 and 200 then
    raise exception 'invalid id' using errcode = '22023';
  end if;
  update public.projects p
  set ref_uses = jsonb_set(p.ref_uses, array[p_item_id], to_jsonb(p_use))
  where p.id = p_project and p.user_id = p_user;
  return jsonb_build_object('found', found);
end;
$$;

-- Browser wrappers ------------------------------------------------------------

-- The signed-in app user, or an error for anonymous calls and OAuth clients.
create function public._app_session_user()
returns uuid
language plpgsql stable
set search_path = ''
as $$
begin
  if auth.uid() is null or (auth.jwt() ->> 'client_id') is not null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

create function public.project_set_brief_fields(p_project uuid, p_fields jsonb, p_expected_rev integer default null)
returns jsonb language sql security definer set search_path = ''
as $$ select public._project_set_brief_fields_for(public._app_session_user(), p_project, p_fields, p_expected_rev); $$;

create function public.project_replace_brief(p_project uuid, p_brief jsonb, p_expected_rev integer default null)
returns jsonb language sql security definer set search_path = ''
as $$ select public._project_replace_brief_for(public._app_session_user(), p_project, p_brief, p_expected_rev); $$;

create function public.project_add_ids(p_project uuid, p_field text, p_ids text[], p_prepend boolean default false, p_use text default null)
returns jsonb language sql security definer set search_path = ''
as $$ select public._project_add_ids_for(public._app_session_user(), p_project, p_field, p_ids, p_prepend, p_use); $$;

create function public.project_remove_ids(p_project uuid, p_field text, p_ids text[])
returns jsonb language sql security definer set search_path = ''
as $$ select public._project_remove_ids_for(public._app_session_user(), p_project, p_field, p_ids); $$;

create function public.project_set_ref_use(p_project uuid, p_item_id text, p_use text)
returns jsonb language sql security definer set search_path = ''
as $$ select public._project_set_ref_use_for(public._app_session_user(), p_project, p_item_id, p_use); $$;

-- Access ----------------------------------------------------------------------

revoke all on function public._project_check_brief(jsonb) from public, anon, authenticated;
revoke all on function public._app_session_user() from public, anon, authenticated;

revoke all on function public._project_set_brief_fields_for(uuid, uuid, jsonb, integer) from public, anon, authenticated;
revoke all on function public._project_replace_brief_for(uuid, uuid, jsonb, integer) from public, anon, authenticated;
revoke all on function public._project_add_ids_for(uuid, uuid, text, text[], boolean, text) from public, anon, authenticated;
revoke all on function public._project_remove_ids_for(uuid, uuid, text, text[]) from public, anon, authenticated;
revoke all on function public._project_set_ref_use_for(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public._project_check_brief(jsonb) to service_role;
grant execute on function public._project_set_brief_fields_for(uuid, uuid, jsonb, integer) to service_role;
grant execute on function public._project_replace_brief_for(uuid, uuid, jsonb, integer) to service_role;
grant execute on function public._project_add_ids_for(uuid, uuid, text, text[], boolean, text) to service_role;
grant execute on function public._project_remove_ids_for(uuid, uuid, text, text[]) to service_role;
grant execute on function public._project_set_ref_use_for(uuid, uuid, text, text) to service_role;

revoke all on function public.project_set_brief_fields(uuid, jsonb, integer) from public, anon;
revoke all on function public.project_replace_brief(uuid, jsonb, integer) from public, anon;
revoke all on function public.project_add_ids(uuid, text, text[], boolean, text) from public, anon;
revoke all on function public.project_remove_ids(uuid, text, text[]) from public, anon;
revoke all on function public.project_set_ref_use(uuid, text, text) from public, anon;
grant execute on function public.project_set_brief_fields(uuid, jsonb, integer) to authenticated;
grant execute on function public.project_replace_brief(uuid, jsonb, integer) to authenticated;
grant execute on function public.project_add_ids(uuid, text, text[], boolean, text) to authenticated;
grant execute on function public.project_remove_ids(uuid, text, text[]) to authenticated;
grant execute on function public.project_set_ref_use(uuid, text, text) to authenticated;
