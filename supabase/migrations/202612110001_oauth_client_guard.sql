-- MCP connectors sign in through Supabase Auth's OAuth 2.1 server. Their
-- access tokens are ordinary user JWTs plus a `client_id` claim, and the anon
-- key is public, so a connector could call PostgREST directly with its token.
-- These restrictive policies keep OAuth-client tokens out of the workspace
-- tables: only the app's own sessions (no `client_id`) pass. The MCP server
-- reaches user data through its own validated, rate-limited code instead
-- (libs/mcp/store.ts, with the service role).
--
-- Every new public table with a policy for `authenticated` needs the same
-- guard; supabase/tests/mcp_guard_test.sql fails if one is missing.

create policy "Only app sessions, not OAuth clients"
on public.saved_items as restrictive for all to authenticated
using ((auth.jwt() ->> 'client_id') is null)
with check ((auth.jwt() ->> 'client_id') is null);

create policy "Only app sessions, not OAuth clients"
on public.collections as restrictive for all to authenticated
using ((auth.jwt() ->> 'client_id') is null)
with check ((auth.jwt() ->> 'client_id') is null);

create policy "Only app sessions, not OAuth clients"
on public.collection_items as restrictive for all to authenticated
using ((auth.jwt() ->> 'client_id') is null)
with check ((auth.jwt() ->> 'client_id') is null);

create policy "Only app sessions, not OAuth clients"
on public.projects as restrictive for all to authenticated
using ((auth.jwt() ->> 'client_id') is null)
with check ((auth.jwt() ->> 'client_id') is null);

create policy "Only app sessions, not OAuth clients"
on public.app_follows as restrictive for all to authenticated
using ((auth.jwt() ->> 'client_id') is null)
with check ((auth.jwt() ->> 'client_id') is null);

-- Billing (202612100001_billing_subscriptions.sql): users may read their own
-- subscription. Assistants don't need it; /mcp checks plans with the service role.
create policy "Only app sessions, not OAuth clients"
on public.subscriptions as restrictive for all to authenticated
using ((auth.jwt() ->> 'client_id') is null)
with check ((auth.jwt() ->> 'client_id') is null);

-- Audience binding ------------------------------------------------------------

-- The MCP resource this deployment serves, e.g. https://feectory.com/mcp. Set
-- it once after deploying:
--   update public.mcp_settings set resource_url = 'https://<your site>/mcp';
-- While it is null, OAuth tokens keep the default audience ("authenticated").
create table public.mcp_settings (
  id boolean primary key default true check (id),
  resource_url text check (resource_url is null or resource_url ~ '^https?://[^/?#]+/mcp$')
);

insert into public.mcp_settings (id) values (true);

alter table public.mcp_settings enable row level security;
revoke all on public.mcp_settings from anon, authenticated;

-- Custom Access Token Hook. Enable it in the Supabase dashboard
-- (Authentication → Hooks → Customize Access Token) after this migration.
-- For tokens issued to an OAuth client it adds the MCP resource to `aud`, so
-- /mcp can check that a token was issued for it (RFC 8707). "authenticated"
-- stays in the list so Supabase keeps treating the token as a user token.
create function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  client text := coalesce(nullif(event ->> 'client_id', ''), nullif(claims ->> 'client_id', ''));
  resource text;
begin
  if client is not null then
    select s.resource_url into resource from public.mcp_settings s where s.id;
    if resource is not null then
      claims := jsonb_set(claims, '{aud}', jsonb_build_array('authenticated', resource));
    end if;
  end if;
  return jsonb_build_object('claims', claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;

grant select on public.mcp_settings to supabase_auth_admin;
create policy "Auth reads the MCP settings"
on public.mcp_settings for select to supabase_auth_admin
using (true);
