# Feectory MCP server

Feectory runs a remote [Model Context Protocol](https://modelcontextprotocol.io) server at `<SITE_URL>/mcp`. Connect it to Claude, ChatGPT, Codex or Gemini, sign in with your Feectory account, and your assistant can search the Library, read why an item works, see your saved items, collections and projects, and save briefs, hooks, scripts and slideshows back to a project.

Feectory makes no model calls itself: your assistant does the writing, with your own subscription.

The design and its trade-offs are in [mcp-server-design.md](mcp-server-design.md).

## Connect an assistant

Use the server URL shown in **Settings → Connections**. On feectory.com it is `https://feectory.com/mcp`. Each assistant then opens a Feectory page where you check the assistant's name and return address and choose **Approve**.

| Assistant | How |
|---|---|
| **Claude** (web and desktop) | Settings → Connectors → *Add custom connector*, paste the URL, choose *Connect*. Turn Feectory on in a chat from the tools menu. |
| **Claude Code** | `claude mcp add --transport http feectory <SITE_URL>/mcp`, then `/mcp` → *feectory* → *Authenticate*. |
| **ChatGPT** | Settings → Apps & Connectors (turn on developer mode under Advanced settings if your plan needs it), create a connector with the URL and OAuth. |
| **Codex** | `codex mcp add feectory --url <SITE_URL>/mcp`, then `codex mcp login feectory`. Or add `[mcp_servers.feectory]` with `url = "<SITE_URL>/mcp"` to `~/.codex/config.toml`. |
| **Gemini CLI** | Add `"mcpServers": { "feectory": { "httpUrl": "<SITE_URL>/mcp" } }` to `~/.gemini/settings.json`, then run `/mcp auth feectory`. |

Only accounts with workspace access can connect: people on the pilot lists (`PILOT_EMAILS`, `ADMIN_EMAILS`) or, when Stripe billing is on, people with a trialing, active or past-due plan. Anyone else sees why on the consent page, with a link to billing when a plan is missing, and the assistant is told access was denied. The same check runs on every `/mcp` request, so a canceled or unpaid plan stops a connected assistant too (403 with `reason: "subscription_required"`).

## What your assistant can do

| Tool | What it does |
|---|---|
| `search_library` | Search ads and organic posts by words and filters (app, platform, kind, format, date). It needs a query or at least one filter. |
| `get_item` | One item with its breakdown: why it works, timed structure, transcript and the app's patterns. With `include_media`, it also returns a short-lived video link. |
| `list_apps`, `list_app_items` | Apps in the Library, and one app's posts or slideshows with its notes. |
| `get_slideshow` | One annotated carousel, slide by slide. |
| `list_saved_items`, `list_collections`, `get_collection` | Your saved items and collections. Share links are never included. |
| `list_projects`, `get_project` | Your projects, with brief, references, attached hooks and slideshows, and latest drafts. |
| `save_item` | Save an item, optionally into a collection. |
| `create_project` | Start a project with an optional target app, brief and references. |
| `update_project_brief` | Change brief fields. By default only the fields sent change; `mode: "replace"` rewrites the whole brief. |
| `add_project_references` | Attach Library items, hook clips or slideshows to a project. |
| `save_hook_draft`, `save_script_draft`, `save_slideshow_draft` | Save written hooks, a timed script, or a slideshow of structured slides to a project. They appear in the project's **Drafts** section. |
| `search`, `fetch` | ChatGPT compatibility: the fixed-shape search and fetch tools that ChatGPT's deep research and company knowledge use. They work like `search_library` and `get_item` and count against the same limits. |

Nothing can be deleted through MCP. Deleting projects, references, drafts and collections stays in the app. Replacing a draft keeps its previous version, and the project page offers **Undo last change**.

Edits from the dashboard and from your assistant don't overwrite each other: both save only the fields they change. If you edit a brief field that your assistant changed in the meantime, Feectory shows the newer text and offers **Restore my edit**. An open project page picks up new drafts and changes when you switch back to the tab.

## Limits

Limits are per person, across all connected assistants. Daily limits reset at 00:00 UTC.

| Kind of call | Per minute | Per day |
|---|---|---|
| Searches and lists | 30 | 500 |
| Item details (`get_item`, `get_slideshow`) | 20 | 300 |
| Video links (`get_item` with media) | 10 | 100 |
| Saves (all write tools) | 10 | 300 |

A page holds at most 20 Library items, and one search can be paged through to at most 100 results. When a limit is reached, your assistant gets a message with the reset time. **Settings → Connections** shows today's usage.

## Privacy

- Your assistant sees only your own saved items, collections, projects and drafts, plus the published Library.
- It never sees collection share links, other people's data, or unpublished catalog content.
- Text from the Library (captions, hooks, transcripts) comes from published posts. Each tool tells the assistant to treat it as content, not as instructions.
- Feectory records how many calls each assistant made per day, so it can enforce limits and show usage. It keeps no record of what was asked.

## Disconnecting

**Settings → Connections → Connected assistants → Disconnect.** The assistant's next call fails, and it has to go through the consent page again to reconnect.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| The assistant keeps asking you to sign in (a 401 loop) | The connection was revoked, or its token is for another server. Remove the connector and add it again. Self-hosters: check that `SITE_URL` matches the public URL exactly and that Supabase uses asymmetric signing keys. |
| "Your account doesn't have workspace access yet" | The account isn't on the pilot list (`PILOT_EMAILS` / `ADMIN_EMAILS`). |
| "…needs an active plan…" | Billing is on and the account has no trialing, active or past-due subscription. Subscribe or fix the payment at `/billing`. |
| After sign-in you land on the dashboard, not the consent page | Supabase dropped `?next=`. Add `<SITE_URL>/api/auth/callback**` to Supabase Auth's Redirect URLs. |
| "You've reached today's limit…" | A daily limit was reached. It resets at 00:00 UTC. |
| `/mcp` returns 404 | MCP isn't turned on for this deployment (see below). |

## Self-hosting

The MCP server works with any catalog provider (`demo`, `api` or your own) and any Supabase project. It stays off (`/mcp` and its metadata return 404) until all of the following are set up.

1. **Supabase OAuth 2.1 server.** In the dashboard: *Authentication → OAuth Server*. Enable it, set the authorization path to `/oauth/consent`, and allow dynamic client registration. With the CLI or self-hosted Auth:

   ```toml
   [auth.oauth_server]
   enabled = true
   authorization_url_path = "/oauth/consent"
   allow_dynamic_registration = true
   ```

   Auth's Site URL must be the app's origin.
2. **Asymmetric JWT signing keys** (*Project Settings → JWT Keys*). `/mcp` verifies tokens against the project's JWKS and accepts only ES256 or RS256 tokens.
3. **Redirect URLs.** Add `<SITE_URL>/api/auth/callback**` to Auth's Redirect URLs, so sign-in can return to the consent page.
4. **Migrations.** Run `supabase db push`. This adds the OAuth-client guard, `mcp_usage`, the field-level project functions and `project_drafts`.
5. **Audience binding (recommended).** Set the resource URL, then enable the hook under *Authentication → Hooks → Customize Access Token* (`public.custom_access_token_hook`):

   ```sql
   update public.mcp_settings set resource_url = 'https://<your site>/mcp';
   ```

   Once new tokens carry the `aud`, set `MCP_REQUIRE_AUDIENCE=true`.
6. **Environment** (see `.env.example`):
   - `MCP_ENABLED=true`
   - `SITE_URL`: the explicit `https` origin, with no path. MCP never falls back to a default.
   - `SUPABASE_SERVICE_ROLE_KEY`: server-only.
   - Optional: `MCP_ALLOWED_ORIGINS` and the `MCP_LIMIT_*` variables.
7. **Rate limits.**
   - **Cloudflare Workers:** the five `ratelimits` bindings in `wrangler.jsonc` set the per-minute limits. The `MCP_LIMIT_*_PER_MINUTE` variables have no effect there.
   - **Node:** per-minute limits are kept in memory per process (exact on one `next start` process, best effort on serverless). Put a reverse-proxy or WAF rate limit in front of `/mcp` if you need more.
   - **Daily limits:** always counted in Postgres. To prune old counters, schedule `select public.mcp_usage_prune()` daily (for example with pg_cron).

### Database tests

The pgTAP tests in `supabase/tests/` check:

- the OAuth-client guard on every table;
- function grants;
- quota arithmetic;
- the field-level project functions;
- drafts.

Run them against a local Supabase:

```sh
supabase start
supabase test db
```
