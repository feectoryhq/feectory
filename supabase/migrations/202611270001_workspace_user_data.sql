-- Workspace data owned by each user: saved items, collections, projects and
-- followed apps. The browser reads and writes these tables directly with the
-- user's session; RLS limits every row to its owner.
--
-- Library items, apps, hooks and slideshows are still catalog ids (text) until
-- the curated catalog tables exist, so these columns carry no foreign key yet.

create function public.touch_updated_at()
returns trigger language plpgsql set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Saved items -----------------------------------------------------------------

create table public.saved_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id text not null check (char_length(item_id) between 1 and 200),
  saved_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- Collections -----------------------------------------------------------------

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  -- Set while the collection is shared; anyone with the token can view it.
  -- Turning sharing off clears it, so old links stop working.
  share_token uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index collections_user_updated on public.collections (user_id, updated_at desc);

create trigger collections_touch
before update on public.collections
for each row execute function public.touch_updated_at();

create table public.collection_items (
  collection_id uuid not null,
  user_id uuid not null default auth.uid(),
  item_id text not null check (char_length(item_id) between 1 and 200),
  added_at timestamptz not null default now(),
  primary key (collection_id, item_id),
  -- Same owner as the collection, so an item can only go into your own.
  foreign key (collection_id, user_id)
    references public.collections (id, user_id) on delete cascade
);

create index collection_items_user on public.collection_items (user_id);

-- Adding or removing an item counts as an update to the collection.
create function public.touch_collection_from_item()
returns trigger language plpgsql set search_path = public
as $$
begin
  update public.collections
  set updated_at = now()
  where id = coalesce(new.collection_id, old.collection_id);
  return null;
end;
$$;

create trigger collection_items_touch
after insert or delete on public.collection_items
for each row execute function public.touch_collection_from_item();

-- Projects --------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  status text not null default 'Idea' check (status in ('Idea', 'In progress', 'Published')),
  format text check (char_length(format) <= 40),
  -- { name, initial, color } of the app the project makes content for.
  target_app jsonb not null default '{}'::jsonb
    check (jsonb_typeof(target_app) = 'object' and pg_column_size(target_app) <= 1024),
  -- { goal, audience, hookAngle, cta, deliverables }
  brief jsonb not null default '{}'::jsonb
    check (jsonb_typeof(brief) = 'object' and pg_column_size(brief) <= 32768),
  ref_ids text[] not null default '{}' check (cardinality(ref_ids) <= 200),
  -- { [item id]: "Opener" | "Tone" | … }
  ref_uses jsonb not null default '{}'::jsonb
    check (jsonb_typeof(ref_uses) = 'object' and pg_column_size(ref_uses) <= 16384),
  hook_ids text[] not null default '{}' check (cardinality(hook_ids) <= 200),
  slideshow_ids text[] not null default '{}' check (cardinality(slideshow_ids) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_user_updated on public.projects (user_id, updated_at desc);

create trigger projects_touch
before update on public.projects
for each row execute function public.touch_updated_at();

-- Followed apps ---------------------------------------------------------------

create table public.app_follows (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  app_slug text not null check (char_length(app_slug) between 1 and 120),
  followed_at timestamptz not null default now(),
  primary key (user_id, app_slug)
);

-- Access ----------------------------------------------------------------------

alter table public.saved_items enable row level security;
alter table public.collections enable row level security;
alter table public.collection_items enable row level security;
alter table public.projects enable row level security;
alter table public.app_follows enable row level security;

revoke all on public.saved_items, public.collections, public.collection_items,
  public.projects, public.app_follows from anon;

grant select, insert, delete on public.saved_items to authenticated;
grant select, insert, update, delete on public.collections to authenticated;
grant select, insert, delete on public.collection_items to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, delete on public.app_follows to authenticated;

create policy "Users manage their saved items"
on public.saved_items for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their collections"
on public.collections for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their collection items"
on public.collection_items for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their projects"
on public.projects for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their followed apps"
on public.app_follows for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.touch_collection_from_item() from public, anon, authenticated;

-- Shared collections ----------------------------------------------------------

-- Read-only view of one shared collection for anyone holding its link,
-- signed in or not. Returns only what the share page shows.
create function public.get_shared_collection(p_token uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'name', c.name,
    'description', c.description,
    'updated_at', c.updated_at,
    'item_ids', coalesce(
      (select jsonb_agg(i.item_id order by i.added_at desc)
       from public.collection_items i
       where i.collection_id = c.id),
      '[]'::jsonb)
  )
  from public.collections c
  where p_token is not null and c.share_token = p_token;
$$;

revoke all on function public.get_shared_collection(uuid) from public;
grant execute on function public.get_shared_collection(uuid) to anon, authenticated;
