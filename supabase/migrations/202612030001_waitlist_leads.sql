-- Waitlist signups from the landing page (POST /api/lead).
--
-- Visitors may add their email but nobody can read the list through the API;
-- the team reads it from the Supabase dashboard. The table already exists in
-- environments created before this migration, so creation is skipped there
-- and only the access rules are applied.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 320),
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;

drop policy if exists "Anyone can join the waitlist" on public.leads;
create policy "Anyone can join the waitlist"
  on public.leads for insert
  to anon, authenticated
  with check (true);
