# Feectory MCP server: design

Status: **draft for review (revision 2: addresses the first review's blocking findings B1–B5 and accuracy notes)**. No code has been written yet. Nothing here is final until the decisions in [§10](#10-open-questions-and-decisions) are confirmed.

This document plans a remote [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server inside the Feectory app. People connect it to Claude (web, desktop and Claude Code), ChatGPT and Codex, or Gemini, and sign in with their own Feectory account. Their assistant can then search the Library, read an item's breakdown, see what is in their collections and projects, and save briefs, hooks, scripts and slideshow drafts back to a project.

---

## Contents

1. [Goals and non-goals](#1-goals-and-non-goals)
2. [Overview and how it fits the current app](#2-overview-and-how-it-fits-the-current-app)
3. [Tools](#3-tools)
4. [Auth model](#4-auth-model)
5. [Data access and schema changes](#5-data-access-and-schema-changes)
6. [Rate limits and abuse prevention](#6-rate-limits-and-abuse-prevention)
7. [Error handling](#7-error-handling)
8. [UI and documentation](#8-ui-and-documentation)
9. [Testing strategy](#9-testing-strategy)
10. [Open questions and decisions](#10-open-questions-and-decisions)
11. [Delivery plan](#11-delivery-plan)
- [Appendix A: custom OAuth server (fallback)](#appendix-a-custom-oauth-server-fallback)

---

## 1. Goals and non-goals

**Goals**

1. A remote MCP server served by the app over **Streamable HTTP** at `https://<SITE_URL>/mcp`.
2. **OAuth through Feectory accounts.** A person adds the connector, signs in to Feectory, approves the client, and can revoke it later from Settings.
3. **Read tools**: search the Library, get an item with its breakdown and "why it works", list an app's items, get a slideshow, list the user's collections and projects.
4. **Write tools**: save an item, create a project and update its brief, save hooks, scripts and slideshow drafts to a project.
5. **Drafts on the project page**, including a slideshow draft rendered from structured slides. Feectory's servers make no model calls; the person's assistant writes the content.
6. **Protect the catalog**: per-user rate limits, published items only, signed short-lived media links, and no bulk export.
7. **Settings → Connections**: setup steps for each assistant and a list of connected clients the person can revoke.
8. **Self-hosting**: the same server works with any `CatalogProvider` and any Supabase project.

**Non-goals (for this phase)**

- Running models on Feectory's servers (no sampling, no server-side generation).
- MCP resources, prompts or subscriptions. Tools are enough for every goal above, and every target client supports them.
- Deleting things through MCP. Deletes stay in the app UI so an assistant can never destroy work. See [§3.4](#34-annotations-and-confirmation).
- Team or shared workspaces. Everything is scoped to one user, like the rest of the workspace.
- An API-key mode. OAuth only, so revocation and the consent screen always apply.

---

## 2. Overview and how it fits the current app

### 2.1 Current architecture (what exists today)

| Area | Today | Files |
|---|---|---|
| Framework | Next.js 15 App Router, React 19, TypeScript | `package.json`, `tsconfig.json` |
| Deployment | Cloudflare Workers via OpenNext (`pnpm cf:build`); Vercel and `next start` still work. R2 incremental cache, D1 tag cache, DO queue. `nodejs_compat`, `global_fetch_strictly_public`, smart placement. | `open-next.config.ts`, `wrangler.jsonc` |
| Middleware | `updateSession()` runs on every non-asset path. It refreshes the Supabase session cookie with `auth.getUser()` (a network call), gates `/dashboard/**` (signed in and on the pilot list), and sends signed-out visitors of `/admin/**` to sign-in. | `middleware.ts`, `libs/supabase/middleware.ts` |
| Auth | Supabase Auth with email magic links and optional Google. The cookie session goes through `@supabase/ssr`. The callback always lands on `/dashboard`. | `app/signin/page.tsx`, `app/api/auth/callback/route.ts`, `libs/supabase/*` |
| Access | `hasPilotAccess(user)` checks `PILOT_EMAILS` ∪ `ADMIN_EMAILS`; `isAdmin(user)` checks `ADMIN_EMAILS`. | `libs/pilot-access.ts` |
| Catalog | `CatalogProvider` with `getCatalog()` (the whole **published** catalog) and optional `getMediaUrl(itemId, variant)`. Providers are `demo`, `empty` and `api` (Data API; fetch cached 60 s, tag `catalog`). `getCatalog` is wrapped in React `cache()`. | `libs/catalog/*` |
| Media | `/api/media/<id>/<variant>` checks access and 302-redirects to a provider-signed link. `thumb` and `poster` are public; `video` needs a pilot user. Redirects can be cached for at most 300 s. | `app/api/media/[id]/[variant]/route.ts`, `libs/catalog/media.ts` |
| User data | Supabase tables `saved_items`, `collections` (+ `collection_items`, `share_token`), `projects` (brief jsonb ≤ 32 KB, `ref_ids`, `ref_uses`, `hook_ids`, `slideshow_ids`) and `app_follows`. RLS gives owner-only access. The **browser** reads and writes them directly through `WorkspaceProvider`. | `supabase/migrations/202611270001_workspace_user_data.sql`, `components/dashboard/WorkspaceProvider.tsx` |
| Project page | Header and status, `BriefEditor` (goal, audience, hookAngle, cta; light markdown), References, and an Assets placeholder. | `components/dashboard/projects/*` |
| Settings → Connections | Placeholder UI. Sample "AI assistants" cards show **fake masked keys**, and a copy box shows `MCP_SERVER_URL = "[YOUR MCP SERVER URL]"`. | `components/dashboard/settings/ConnectionsView.tsx`, `libs/dashboard/settings-data.ts` |
| Tests | `node:test` + `tsx`, with c8 coverage. Logic lives in `libs/`; route files stay thin. CI runs typecheck, lint and `test:coverage`. | `tests/README.md`, `.github/workflows/checks.yml` |

### 2.2 Target architecture

```mermaid
flowchart LR
  subgraph Client["Assistant (Claude / ChatGPT / Codex / Gemini)"]
    mcpc[MCP client]
  end
  subgraph App["Feectory app (Next.js on Workers / Node)"]
    prm["/.well-known/oauth-protected-resource"]
    mcp["POST /mcp<br/>(stateless Streamable HTTP)"]
    consent["/oauth/consent<br/>(approve / deny)"]
    tools["libs/mcp/*<br/>tools · auth · limits"]
    settings["Settings → Connections"]
    project["Project page · drafts"]
  end
  subgraph Supabase
    as["Auth · OAuth 2.1 server<br/>/auth/v1/oauth/*"]
    db[("Postgres<br/>workspace + project_drafts<br/>+ mcp_usage")]
  end
  cat{{"CatalogProvider<br/>demo / api / your own"}}

  mcpc -- "1. POST /mcp (no token) → 401 + WWW-Authenticate" --> mcp
  mcpc -- "2. discover" --> prm
  mcpc -- "3. DCR, authorize (PKCE), token" --> as
  as -- "authorization_id" --> consent
  mcpc -- "4. Bearer JWT" --> mcp
  mcp --> tools
  tools -- "verify JWT (JWKS), quota, user data" --> db
  tools -- "getCatalog / getMediaUrl" --> cat
  settings -- "getUserGrants / revokeGrant" --> as
  project -- "browser session (RLS)" --> db
```

The server is **one route handler**, `app/mcp/route.ts`. It is thin and delegates to `libs/mcp/` so the logic can be unit tested, following `tests/README.md`.

### 2.3 Transport and runtime

- **SDK.** Use the official TypeScript SDK, `@modelcontextprotocol/sdk`, through its Web-standard Streamable HTTP transport, which takes a `Request` and returns a `Response`. That fits a Next.js route handler on both Workers and Node. `zod` is a peer dependency and is used for tool schemas. `jose` verifies tokens.
- **Stateless.** No session IDs and no server-held streams. Each `POST /mcp` builds a fresh `McpServer` with the tools registered and handles one JSON-RPC message.
  - Responses are plain `application/json` (`enableJsonResponse`). No tool is long-running and the server sends no notifications, so SSE is never needed.
  - This works on Workers, where nothing survives between requests. It also matches the 2025-11-25 spec's guidance and the 2026-07-28 spec, which removes sessions entirely.
- **Methods.**
  - `POST /mcp` handles JSON-RPC.
  - `GET /mcp` and `DELETE /mcp` return **405** with `Allow: POST`. There are no standalone SSE streams or sessions to delete.
  - `OPTIONS` returns a CORS preflight response (see [§4.7](#47-cors-and-origin-checks)).
- **Runtime.** Node runtime (the default). OpenNext on Cloudflare does not support `export const runtime = "edge"`. Set `export const dynamic = "force-dynamic"`.
- **Protocol versions.** Target the 2025-11-25 protocol, which current Claude, ChatGPT, Codex and Gemini clients speak. Accept older versions the SDK negotiates (2025-06-18, 2025-03-26). Pin an SDK version that also answers 2026-07-28 clients (`server/discover`, per-request `_meta`, required `resultType`) as soon as the SDK supports it. The tool layer does not depend on the protocol version. See [§10 Q6](#10-open-questions-and-decisions).
- **Middleware.**
  - Exclude `/mcp` and `/.well-known/` from the `middleware.ts` matcher. Today every request pays a Supabase `auth.getUser()` round trip to refresh a cookie session, which an MCP request never has.
  - `/oauth/consent` stays in the matcher so its session is refreshed. It gets its own gate that **preserves the query string** (see [§4.4](#44-consent-page)).
- **Bundle size.** The SDK, zod and jose add to the Worker bundle. Check `pnpm cf:build` output against the Workers size limit in the first PR.

### 2.4 Catalog and self-hosting

Tools read the catalog **only** through `getCatalogProvider()` and `getCatalog()` from `libs/catalog/server.ts`. They never call the Data API directly.

- A self-hoster's `demo`, `empty`, `api` or custom provider therefore works unchanged. The MCP server sees exactly the published catalog the dashboard sees.
- Search, pagination and caps run in `libs/mcp/catalog-queries.ts` over the `Catalog` object.
- An **optional** provider method, `searchItems?(query, filters, page)`, can be added later for catalogs too large to scan in memory. The in-memory implementation is the fallback, so existing providers keep working.

Self-hosters need:

| Setting | Purpose |
|---|---|
| `SITE_URL` (already exists) | Required for MCP. Builds the canonical resource URL `${SITE_URL}/mcp` and absolute links. MCP **fails closed** on it; see the note below. |
| `MCP_ENABLED=true` | Turns the server on. Without it, `/mcp` and the metadata routes return 404 and the Settings section explains how to enable it. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only. Used by `libs/mcp/` for user-scoped data access and quotas (see [§5.1](#51-how-the-server-reads-and-writes-user-data)). Never prefixed `NEXT_PUBLIC_`. |
| Supabase OAuth 2.1 server enabled | Dashboard: *Authentication → OAuth Server*. CLI or self-hosted: `[auth.oauth_server] enabled = true`, `authorization_url_path = "/oauth/consent"`, `allow_dynamic_registration = true`. Site URL must be the app's origin. |
| Optional `MCP_ALLOWED_ORIGINS` | Extra browser origins allowed to call `/mcp`, for example the MCP Inspector. |

**`SITE_URL` fails closed.** `libs/seo.ts` falls back to `https://feectory.com` in production when `SITE_URL` is unset. That is fine for canonical links, but wrong for an OAuth resource identifier: a self-hosted copy would advertise Feectory's URL as its resource.

So `libs/mcp/config.ts` reads `process.env.SITE_URL` directly and never uses the SEO fallback. MCP counts as **not configured** when any of these is true:

- `SITE_URL` is unset or empty.
- `SITE_URL` is not an absolute URL.
- `SITE_URL` is not `https`. Plain `http` is allowed only for `localhost`, `127.0.0.1` and `[::1]` in development.
- `SITE_URL` has a path, query or credentials.
- `MCP_ENABLED` is not `true`.

When not configured:

- `/mcp` and both `/.well-known/oauth-protected-resource` routes return **404**.
- The consent page shows "MCP isn't set up on this server" and calls `denyAuthorization`.
- Settings explains which variables are missing.

The same check runs in tests.

---

## 3. Tools

### 3.1 Conventions

- **Names** are `snake_case` verbs. Descriptions say what the tool returns and when to use it, and warn that catalog text (captions, transcripts, hooks) is third-party content. That warning is a prompt-injection hint for the model.
- **Inputs** are defined with zod, and the SDK emits JSON Schema. Strings are trimmed and have explicit maximum lengths. IDs use the same limits as the database (`item_id` 1–200 characters, UUIDs for projects and collections).
- **Outputs.** Every tool declares an `outputSchema` and returns `structuredContent`. It also returns one `text` content block: a short human-readable summary followed by the JSON, for clients that ignore structured output.
- **Links.** Every entity has a `url` deep link to the Feectory page (`routes.item(id)` etc. made absolute with `SITE_URL`), so the assistant can point the person to it.
- **Pagination.**
  - Cursors are base64url of `{ o: offset, q: hash(query+filters) }`. They are **not signed**. They are opaque only in the sense that clients are told not to build them.
  - Security does not depend on the cursor. On every call the server decodes it and re-checks it:
    - `o` must be a non-negative integer below the tool's depth cap.
    - `q` must match the current query and filters.

    Anything else is `invalid_cursor`.
  - A hand-edited cursor can therefore only reach pages the caps already allow.
  - Page size and **total depth** are capped per tool (see [§6.3](#63-no-bulk-export)). Past the depth cap, `nextCursor` is `null` and `truncated: true` tells the model to narrow the search.
- **Published only.** Everything comes from `getCatalog()`, which contains only published content. A removed or unpublished ID is "not found", never an error that reveals that it existed.

### 3.2 Read tools

All read tools have the annotations `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true` and `openWorldHint: false`.

| Tool | Purpose | Input | Output (summary) | Caps |
|---|---|---|---|---|
| `search_library` | Find ads and organic posts by text and filters | `query?` (≤200), `app_slug?`, `platform?` (`TikTok`, `Instagram`, `Meta`, `YouTube`; `Link` is not a filter value), `kind?` (`Ad`, `Organic`), `format?`, `published_after?` (date), `sort?` (`relevance`, `newest`), `limit?` (1–20, default 10), `cursor?` | `items: ItemSummary[]`, `nextCursor`, `truncated` | Needs `query` or at least one filter. Depth 100 per query. |
| `get_item` | One item with its breakdown and "why it works" | `item_id`, `include_transcript?` (default `true`), `include_media?` (default `false`) | `item: ItemDetail` | Counts against the **detail** quota. `include_media` also counts against the **media** quota. |
| `list_apps` | Apps in the catalog, used to find slugs | `group?`, `query?`, `limit?` (≤50), `cursor?` | `apps: AppSummary[]` with counts and `following` | Depth 200 |
| `list_app_items` | An app's posts or slideshows, plus its curated notes | `app_slug`, `content?` (`posts` default, or `slideshows`), `kind?`, `platform?`, `limit?` (≤20), `cursor?` | `app: AppSummary & { notes }`, `items` or `slideshows`, `nextCursor` | Depth 100 per app and filter set |
| `get_slideshow` | One annotated carousel, slide by slide | `slideshow_id` | `slideshow: SlideshowDetail` (slides with `text`, `role`, `note`, `bg`) | Detail quota |
| `list_saved_items` | The person's saved items | `limit?` (≤50), `cursor?` | `items: (ItemSummary \| UnavailableItem)[]` | Depth 500 (own data) |
| `list_collections` | The person's collections | `limit?` (≤50), `cursor?` | `collections: { id, name, description, shared, itemCount, updatedAt, url }[]` | Share tokens are **never** returned |
| `get_collection` | One collection's items | `collection_id`, `limit?` (≤50), `cursor?` | `collection`, `items: (ItemSummary \| UnavailableItem)[]` | Depth 500 |
| `list_projects` | The person's projects | `status?`, `limit?` (≤50), `cursor?` | `projects: { id, name, status, format, targetApp, updatedAt, draftCount, url }[]` | |
| `get_project` | One project: brief, references and drafts | `project_id`, `include_drafts?` (default `true`) | `project: ProjectDetail` (brief, references as `ItemSummary` with `use`, hook and slideshow summaries, `drafts: DraftSummary[]` latest 20) | |

The main shapes are defined in `libs/mcp/schemas.ts`:

```ts
const ItemSummary = z.object({
  id: z.string(), url: z.string().url(),
  app: z.string(), appSlug: z.string().nullable(),
  kind: z.enum(["Ad", "Organic"]),
  platform: z.enum(["TikTok", "Instagram", "Meta", "YouTube", "Link"]), // mirrors LibraryItem["platform"]
  format: z.string(),
  duration: z.string(), publishedAt: z.string(),
  hook: z.string(), caption: z.string(), advertiser: z.string().optional(),
  hasBreakdown: z.boolean(),
  thumbnailUrl: z.string().url().optional(), // public /api/media/<id>/thumb, only when hasMediaVariant(item, "thumb")
});

const ItemDetail = ItemSummary.extend({
  sourceUrl: z.string().url().optional(),
  breakdown: z.object({
    specs: z.string(),
    whyItWorks: z.object({ summary: z.string(), points: z.array(z.string()) }),
    structure: z.array(z.object({ label: z.string(), start: z.number(), end: z.number(), text: z.string() })),
    transcript: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })).optional(),
    note: z.string(),
  }).nullable(),                       // null when hasBreakdown is false: never invented
  media: z.union([
    z.object({ type: z.literal("hosted"), video: z.object({ url: z.string().url(), expiresAt: z.string() }).nullable(),
               width: z.number().nullable(), height: z.number().nullable(), durationSeconds: z.number().nullable() }),
    z.object({ type: z.literal("embed"), embedUrl: z.string().url() }),
  ]).optional(),                       // only with include_media
  appPatterns: z.array(z.string()),    // from appNotes, so "why it works" has context
});

const UnavailableItem = z.object({ id: z.string(), available: z.literal(false) }); // saved but no longer published
```

`breakdown` reuses `hasBreakdown()` and `EMPTY_ANALYSIS` from `libs/dashboard/ad-detail.ts`, so MCP output matches what the Ad page shows.

Mapping from the catalog types (`types/dashboard.ts`) is explicit in `libs/mcp/tools/library.ts`, not a spread. New catalog fields therefore never leak into MCP output by accident.

| Catalog field | MCP field |
|---|---|
| `AdAnalysis.why` | `breakdown.whyItWorks` |
| `AdAnalysis.segments` | `breakdown.structure`. Each segment's `short` (a phone-only label) is dropped. |
| `AdAnalysis.hookAccent` | Dropped (a display detail) |
| `AdAnalysis.specs`, `note`, `transcript` | Same names |
| `LibraryItem.platform` | Same values, including `"Link"`. Published catalog items should not have it, since only browser-added links do, but the output enum accepts it rather than failing. |
| `LibraryItem.bg`, `appColor`, `initial`, `pending` | Dropped (UI only) |
| `thumbnailUrl` | Emitted only when `hasMediaVariant(item, "thumb")`, from `libs/catalog/media.ts` |

### 3.3 Write tools

All write tools have the annotations `readOnlyHint: false`, `destructiveHint: false` and `openWorldHint: false`. `idempotentHint` is set per tool, as listed below.

| Tool | Purpose | Input | Output | Notes |
|---|---|---|---|---|
| `save_item` | Save an item, optionally into a collection | `item_id`, `collection_id?` | `{ saved: true, collectionId?, url }` | Idempotent (upsert, like `WorkspaceProvider`). Only published catalog IDs are accepted. |
| `create_project` | Start a project, optionally with a brief and references | `name` (1–120), `target_app?` `{ name ≤60 }`, `status?`, `format?` (≤40), `brief?` (`BriefInput`), `reference_item_ids?` (≤20) | `{ project: { id, url } }` | Not idempotent. A soft cap of 200 projects per user. |
| `update_project_brief` | Change brief fields | `project_id`, `brief: BriefInput` (at least one field), `mode?` (`merge` default, or `replace`) | `{ project: { id, url, brief } }` | Idempotent. Same 32 KB limit as the column. |
| `add_project_references` | Attach catalog items, hooks or slideshows to a project | `project_id`, `item_ids?`, `hook_ids?`, `slideshow_ids?` (each ≤20 per call), `use?` (`Opener`, `Tone`, `Structure`, `Pacing`, `Format`, `CTA`, `Visuals`) | `{ added, skipped: [{ id, reason }] }` | Idempotent. Keeps the existing 200-per-array caps. Unknown or unpublished IDs are skipped. |
| `save_hook_draft` | Save written hook lines to a project | `project_id`, `title?` (≤120), `hooks: { text ≤300, angle? ≤80, reference_item_id? }[]` (1–20), `draft_id?` (replace) | `{ draft: DraftSummary }` | |
| `save_script_draft` | Save a script | `project_id`, `title` (≤120), `format?` (≤40), `duration_seconds?` (≤600), `sections: { label ≤40, start?, end?, voiceover? ≤1000, on_screen_text? ≤300, visual? ≤500 }[]` (1–30), `caption?` (≤2200), `reference_item_ids?` (≤20), `draft_id?` | `{ draft }` | |
| `save_slideshow_draft` | Save a slideshow made of structured slides | `project_id`, `title` (≤120), `platform` (`TikTok`, `Instagram`), `slides: { text ≤300, role? ≤40, note? ≤500, bg? (hex) }[]` (1–20), `caption?` (≤2200), `reference_slideshow_id?`, `draft_id?` | `{ draft }` | Rendered by the project page (see [§8.1](#81-project-page-drafts)). |

`BriefInput` is `{ goal?, audience?, hookAngle?, cta?, deliverables? }`. Each field is a string of at most 4000 characters, in the same light markdown `BriefEditor` already reads. `@[label](itemId)` mentions are kept only when `itemId` is a published item; others are turned into plain text.

`draft_id` replaces the body of an existing draft of the same kind in the same project. Every draft records which client wrote it (see [§5.2](#52-migrations)).

**`target_app`.** `create_project` accepts only `{ name }`. The server fills the rest the same way the app does:

- **Name.** Matched case-insensitively against catalog apps. A match stores that app's `{ name, initial, color }`.
- **No match.** `initial` is the first character of the trimmed name, upper-cased. `color` comes from `APP_COLORS` in `libs/dashboard/project-data.ts`. `ProjectFormModal` picks by the number of apps; MCP has no such list, so it uses a stable hash of the name modulo `APP_COLORS.length`. The same name always gets the same colour.

**Project writes never send whole objects.** Every project-changing tool calls a field-level RPC from [§5.5](#55-concurrent-edits-between-the-dashboard-and-mcp):

- `update_project_brief` merges only the given brief keys.
- `add_project_references` appends to arrays without duplicates.

An open dashboard tab is protected from these writes and does not overwrite them.

### 3.4 Annotations and confirmation

- Annotations are hints. Clients use them to decide when to ask the person before running a tool; Claude and ChatGPT, for example, ask before write tools.
- No tool deletes or overwrites user content, with two exceptions:
  - `update_project_brief` with `mode: "replace"`. Its description says so explicitly.
  - `draft_id` replacing an existing draft of the same kind in the same project (whether saved by this assistant or another connected client). A replaced draft keeps a `previous_body`, so the page can offer "Undo" through the `project_draft_undo` RPC ([§5.2](#52-migrations)).
- Removing references, drafts, projects and collections stays in the app.

### 3.5 Where the tools live

```
app/mcp/route.ts                         thin: POST/GET/DELETE/OPTIONS → libs/mcp/http.ts
libs/mcp/http.ts                         origin/CORS, bearer auth, burst limit, SDK transport
libs/mcp/server.ts                       buildServer(ctx): registers tools, returns McpServer
libs/mcp/auth.ts                         verifyAccessToken(), challenge headers
libs/mcp/metadata.ts                     protected-resource metadata document
libs/mcp/limits.ts                       quota classes, RateLimiter interface + implementations
libs/mcp/store.ts                        UserStore: user-scoped reads/writes (service role, always filtered by user_id)
libs/mcp/catalog-queries.ts              search, filters, pagination, caps over Catalog
libs/mcp/cursor.ts                       cursors (unsigned; re-validated against caps on every call)
libs/mcp/config.ts                       fail-closed MCP config (explicit SITE_URL, MCP_ENABLED)
libs/mcp/schemas.ts                      zod input/output schemas
libs/mcp/tools/{library,workspace,projects,drafts}.ts   handlers: (input, ctx) => result
libs/access.ts                           one workspace access check (pilot/admin today, subscription later)
libs/safe-redirect.ts                    validates the sign-in `next` path
app/api/mcp/metadata/route.ts            protected-resource metadata (reached via rewrites from /.well-known/…)
```

Every tool handler is a pure function of `(input, ctx)`, where `ctx = { user, clientId, catalog, provider, store, limits, siteUrl }`. Tests pass fakes for each of these.

---

## 4. Auth model

### 4.1 Options

| | **A. Supabase Auth OAuth 2.1 server** (recommended) | **B. Custom OAuth server in the app, tables in Supabase** |
|---|---|---|
| What it is | Supabase Auth acts as the authorization server: authorize, token, DCR, refresh, JWKS. The app provides the consent page. | The app implements `/oauth/authorize`, `/oauth/token`, `/oauth/register` and `/oauth/revoke`, and stores clients, codes, grants and hashed tokens in Postgres. |
| Code we own | Consent page, token verification, Settings list and revoke (SDK calls) | All of OAuth 2.1, including PKCE, code reuse, refresh rotation and reuse detection, DCR or CIMD validation with SSRF guards, metadata, and revocation |
| Sign-in reuse | The person's existing Supabase session on the consent page | Same |
| Client registration | **DCR** (opt-in, `allow_dynamic_registration`) and pre-registered clients. **No CIMD** in the docs. | DCR and **CIMD**. CIMD is the 2026-07-28 spec's preferred method; DCR is deprecated but supported for at least 12 months. |
| Audience binding (RFC 8707) | Not built in. `aud` is `authenticated` by default. It can be set with a **Custom Access Token Hook** when `client_id` is present. | Native |
| Scopes | Only `openid`, `email`, `profile`, `phone`. No custom scopes yet. | `feectory:read`, `feectory:write`, with step-up |
| Revocation | `supabase.auth.oauth.getUserGrants()` / `revokeGrant(clientId)` end refresh tokens. Access JWTs live until `exp` (1 h) unless the server also checks the session (see [§4.5](#45-token-verification-on-each-request)). | Immediate (opaque tokens looked up on every call) |
| Self-hosting | Same feature in Supabase CLI and self-hosted Auth (`[auth.oauth_server]`) | No extra dependency |
| Maturity | **Beta** at the time of writing | As mature as our code |

**Recommendation: A, gated by a short spike.** Option A keeps OAuth's security-critical parts in a maintained identity server, reuses sign-in, and gives revocation for free. Its gaps (no CIMD, no custom scopes, `aud`) are either acceptable for now or solvable with the access token hook.

If the spike in [§11](#11-delivery-plan) fails any of these checks, fall back to B ([Appendix A](#appendix-a-custom-oauth-server-fallback)):

- (a) Claude, ChatGPT, Codex and Gemini all complete DCR against Supabase.
- (b) The hook can bind `aud` to our resource.
- (c) `getUserGrants` and `revokeGrant` work from the browser SDK version we ship.
- (d) **An OAuth-client token is rejected** by:
  - the Auth user-update API (`PUT /auth/v1/user`);
  - identity linking and unlinking (`/auth/v1/user/identities/*`);
  - the MFA factor APIs (`/auth/v1/factors*`);
  - Supabase's OAuth consent and grant APIs (behind `approveAuthorization`, `denyAuthorization`, `getUserGrants`, `revokeGrant`);
  - global logout (`POST /auth/v1/logout?scope=global`);
  - the Storage API.

  If Supabase accepts such a token on user-update, identity linking/unlinking, MFA factors, or the OAuth consent/grant APIs, option A is **ruled out** regardless of (a) to (c). See [§4.8](#48-what-else-an-oauth-access-token-can-do).

The tool layer does not change either way. Only `libs/mcp/auth.ts` and the Settings data source do.

### 4.2 Flow (option A)

```mermaid
sequenceDiagram
  participant C as MCP client
  participant M as Feectory /mcp
  participant S as Supabase Auth (AS)
  participant U as Person (browser)
  participant P as Feectory /oauth/consent

  C->>M: POST /mcp (no token)
  M-->>C: 401 WWW-Authenticate: Bearer resource_metadata="<SITE_URL>/.well-known/oauth-protected-resource/mcp"
  C->>M: GET /.well-known/oauth-protected-resource/mcp
  M-->>C: { resource: "<SITE_URL>/mcp", authorization_servers: ["https://<ref>.supabase.co/auth/v1"], ... }
  C->>S: GET /.well-known/oauth-authorization-server/auth/v1
  C->>S: POST /auth/v1/oauth/clients/register (DCR)
  C->>U: open /auth/v1/oauth/authorize?...&code_challenge(S256)&resource=<SITE_URL>/mcp
  U->>S: authorize
  S->>P: redirect /oauth/consent?authorization_id=…
  P->>U: sign in if needed (keeps the query), check access, show consent
  U->>P: Approve
  P->>S: auth.oauth.approveAuthorization(authorization_id)
  S-->>U: redirect to client redirect_uri?code&state
  C->>S: POST /auth/v1/oauth/token (code + code_verifier)
  S-->>C: access JWT (1 h, client_id claim) + refresh token
  C->>M: POST /mcp Authorization: Bearer <JWT>
  M->>M: verify JWT, access, quota
  M-->>C: result
```

- **PKCE.** S256 is required by every target client. Supabase also accepts `plain`; the consent page **rejects** authorizations whose details show a non-S256 challenge, if the details API exposes it. Otherwise this is noted as an accepted Supabase limitation.
- **`resource`.** Clients send `resource=<SITE_URL>/mcp`. Supabase ignores it today, so audience binding comes from the hook (see [§4.5](#45-token-verification-on-each-request)).

### 4.3 Metadata endpoints

- **Protected resource metadata (RFC 9728)**, served by the app:
  - `GET /.well-known/oauth-protected-resource/mcp` (the path-inserted form for the resource `/mcp`)
  - `GET /.well-known/oauth-protected-resource` (root, for clients that only try it)

  Both return the same document:

  ```json
  {
    "resource": "https://feectory.com/mcp",
    "authorization_servers": ["https://<project-ref>.supabase.co/auth/v1"],
    "bearer_methods_supported": ["header"],
    "scopes_supported": ["email"],
    "resource_name": "Feectory",
    "resource_documentation": "https://feectory.com/dashboard/settings/connections"
  }
  ```

  `authorization_servers` comes from `NEXT_PUBLIC_SUPABASE_URL + "/auth/v1"`, or from the issuer if a Supabase custom domain is used. The document is cacheable (`public, max-age=3600`).

  One route handler, `app/api/mcp/metadata/route.ts`, serves both URLs. A `rewrites()` entry in `next.config.js` sends `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/:path*` to the route path `/api/mcp/metadata`.

  This keeps every MCP route under `app/api/`, next to `/api/media`. Both public URLs are covered by an integration test and checked after `pnpm cf:build`. The route returns 404 unless MCP is configured ([§2.4](#24-catalog-and-self-hosting)).

- **Authorization server metadata (RFC 8414)** is served by **Supabase** at its issuer: `https://<ref>.supabase.co/.well-known/oauth-authorization-server/auth/v1`. The app does **not** serve its own `/.well-known/oauth-authorization-server`, because its `issuer` would not match its URL. Only if E2E testing shows a target client still assumes the AS lives on the MCP origin (the 2025-03-26 behaviour) do we add a compatibility route, and we document why. See [§10 Q3](#10-open-questions-and-decisions).

### 4.4 Consent page

`app/oauth/consent/page.tsx` (server component) with `actions.ts` (server actions):

1. **Read** `authorization_id` from the query. It must be present and shaped like a UUID; otherwise show an error page.
2. **Sign in if needed.**
   - **Redirect.** Without a session, redirect to `/signin?next=<encoded>`. The value is URL-encoded as a whole: `encodeURIComponent("/oauth/consent?authorization_id=…")`, so its own `?` and `=` survive.
   - **Validation.** `libs/safe-redirect.ts` exports `safeNextPath(value)`. Next.js `searchParams` and `URLSearchParams.get("next")` already decode the query value once, so `safeNextPath` does **not** decode again. It parses against a dummy origin and keeps the path only if all of these hold:
     - it is same-origin;
     - its `pathname` is `/oauth/consent`, `/dashboard`, or starts with `/oauth/consent/` or `/dashboard/` (an exact or `/` boundary check, so `/oauth/consentX` and `/dashboardfoo` are rejected);
     - it does not contain `//` or `\` before the path.

     Anything else falls back to `config.auth.callbackUrl`.
   - **Sign-in page.** `app/signin/page.tsx` reads `next`, validates it, and appends it encoded to the callback URL in both the magic-link `emailRedirectTo` and the Google `redirectTo` (`/api/auth/callback?next=…`). Its "already signed in" redirect also uses it.
   - **Callback route.** `app/api/auth/callback/route.ts` reads `next`, validates it again (the query string is attacker-controlled), and redirects there instead of the fixed `config.auth.callbackUrl` (the `NextResponse.redirect` on the success path, line 30). The error path keeps `next` on `/signin?error=callback&next=…`.
   - **Supabase setup.** Add `<SITE_URL>/api/auth/callback?next=**` (or `<SITE_URL>/api/auth/callback**`) to Supabase Auth's **Redirect URLs** allow-list. Otherwise Supabase drops the query and the person lands on `/dashboard`. This goes in the README setup steps and the self-hosting checklist.
3. **Check access** with `libs/access.ts`. The person must have pilot access today, or a subscription later. If not, show the pending-access message and a **Deny** that calls `denyAuthorization` so the client gets `access_denied` instead of hanging.
4. **Get details.** Call `supabase.auth.oauth.getAuthorizationDetails(authorization_id)` with the cookie session. If the response has no `authorization_id`, consent was already given and the page redirects to `redirect_url`.
5. **Show the consent screen.** Every `name` comes from the client's own unverified registration, so the page uses careful wording.
   - **Title:** "**{client.name}** wants to use your Feectory account".
   - **The full `redirect_uri`** shown in monospace, with its host emphasised, plus a note: "Only approve if you started this from your assistant just now." An amber warning appears when it is `http:` and not loopback (`localhost`, `127.0.0.1`, `[::1]`): "This app will receive your access over an unencrypted connection." A custom scheme such as `vscode://…` or `cursor://…` gets a note naming the scheme. Unknown or suspicious URIs are not blocked, because Supabase already matched them exactly against the client's registered list. The person decides with the full URI in front of them.
   - **What it can do:** "Search the Library and read breakdowns", "See your saved items, collections and projects", "Save items, create projects and briefs, and save drafts to projects". It cannot delete anything or see share links.
   - **Signed-in account email** with a "Not you? Switch account" link.
   - **Approve / Deny** buttons. Both are server actions, POST-only, and get Next's built-in CSRF protection for server actions.
     - **Approve re-checks.** The approve action does **not** trust what the page rendered. It reads the cookie session again, re-runs `getWorkspaceAccess(user)` (access may have been removed since render), and re-calls `getAuthorizationDetails(authorization_id)` to confirm the authorization still exists and belongs to this session. Only then does it call `approveAuthorization`.
     - **Deny** calls `denyAuthorization` after the session check only.
     - **Redirect.** Both then redirect to the `redirect_url` Supabase returns. Next's `redirect()` from a server action is only known to work for `http(s)` URLs. Loopback redirects (Claude Code, Codex and Gemini CLI use `http://localhost:<port>/…` or `http://127.0.0.1:<port>/…`) and custom-scheme redirects are verified in the spike. If `redirect()` mishandles them, the action returns the URL and a small client component calls `window.location.assign(url)`.
6. **Headers.** The page sets `X-Frame-Options: DENY`, which is already global, so it cannot be clickjacked. It is `noindex`.

### 4.5 Token verification on each request

`libs/mcp/auth.ts` runs `verifyAccessToken(request)`:

1. **Parse the header.** `Authorization: Bearer <jwt>`; the token is accepted from no other place. If missing → 401 with the challenge.
2. **Verify the JWT with `jose`.**
   - Use `createRemoteJWKSet(<SUPABASE_URL>/auth/v1/.well-known/jwks.json)`. The JWKS is cached in module scope, which survives within a Worker isolate.
   - Check `iss` = Supabase issuer, `exp`, `alg ∈ {ES256, RS256}`. This needs Supabase **asymmetric signing keys**. HS256 projects cannot be verified without sharing the JWT secret, so MCP requires asymmetric keys and the setup docs say so.
3. **Require an OAuth client token.** `client_id` must be present. Ordinary browser session tokens have no `client_id` and are rejected, so a stolen cookie token is not an MCP credential.
4. **Check the audience.**
   - With the hook in place, `aud` must include `<SITE_URL>/mcp`. The hook sets `aud: ["authenticated", "<SITE_URL>/mcp"]` when `client_id` is present.
   - Until the spike confirms the hook, accept `aud = "authenticated"` together with `client_id`, and log a warning. See [§10 Q2](#10-open-questions-and-decisions).
5. **Check access** with `libs/access.ts` using the `email` claim. If denied → **403** (see [§7](#7-error-handling)).
6. **Check the session is still live, combined with quota.**
   - A single RPC, `mcp_begin_call(p_user, p_session, p_client, p_tool, p_classes text[], p_daily_limits int[])`, checks that the `session_id` is still in `auth.sessions` (it is removed when the grant is revoked). It then takes one unit of quota in **every** class the call needs, all or nothing: `get_item` with media passes `{detail, media}`. The full definition is in [§5.2](#52-migrations).
   - This makes **revocation effective within one call** instead of up to an hour, with one database round trip per tool call. See [§5.2](#52-migrations) and [§6](#6-rate-limits-and-abuse-prevention).

Access JWTs last 1 hour; clients refresh with their refresh token. Tokens and `Authorization` headers are never logged. Log lines carry only `user_id`, `client_id`, tool and status.

### 4.6 Connected clients and revocation

- **Settings** lists grants with `supabase.auth.oauth.getUserGrants()` from the browser session.
- **Each row shows** client name, connected date, last used and calls today. The last two come from `mcp_usage` by `client_id`.
- **Revoke** calls `supabase.auth.oauth.revokeGrant(clientId)`. That ends the client's sessions and refresh tokens, and the session check in [§4.5](#45-token-verification-on-each-request) stops its access token on the next call.
- **Reconnecting** is just going through consent again.

### 4.7 CORS and origin checks

- Requests **without** `Origin` are allowed. Server-to-server clients such as Claude, ChatGPT, Codex and Gemini backends and CLIs send none.
- Requests **with** `Origin` must match the app origin or `MCP_ALLOWED_ORIGINS`; otherwise **403**, as the spec requires.
- Allowed origins get CORS headers:
  - `Access-Control-Allow-Origin` (echoed)
  - `Access-Control-Allow-Headers: authorization, content-type, mcp-protocol-version, mcp-method, mcp-name`
  - `Access-Control-Expose-Headers: www-authenticate, mcp-protocol-version`
- The protected-resource metadata is served with `Access-Control-Allow-Origin: *`. It is public.

### 4.8 What else an OAuth access token can do

With option A, the access token a client receives is a **normal Supabase user JWT** (`role: authenticated`, `sub`, `session_id`) plus a `client_id` claim. Any client that registers itself through DCR and is approved by the person holds one. Supabase's anon key is public, so the client can present the token to **every** Supabase API, not just to `/mcp`.

The design must assume a malicious or compromised assistant integration and limit what the token can do outside `/mcp`:

| Surface | What a user JWT can normally do | Risk if an OAuth token is accepted | Mitigation |
|---|---|---|---|
| PostgREST: workspace tables (`saved_items`, `collections`, `collection_items`, `projects`, `app_follows`, `project_drafts`) | Read and write own rows under RLS | Bypasses MCP validation, quotas and the no-delete rule. It could delete all projects, or turn on collection sharing and read the `share_token`. | Restrictive `client_id is null` policy on every table ([§5.1](#51-how-the-server-reads-and-writes-user-data), [§5.2](#52-migrations)). A schema test makes sure no table is missed ([§9.3](#93-database-tests-local-before-merge)). |
| PostgREST: `mcp_usage` | Select own rows | Low (own usage counts) | Covered by the same restrictive policy |
| PostgREST: `leads` (`insert … to anon, authenticated with check (true)`) | Insert any email | None beyond what the public anon key already allows. Anyone can insert without a token. | None needed. It is noted so the guard test treats it as a known exception (anon-writable by design). |
| RPCs: `get_shared_collection(uuid)` | Read a shared collection by token | None new (anon can already call it) | None. New RPCs (`project_*`, `project_draft_undo`) check `client_id is null` themselves ([§5.5](#55-concurrent-edits-between-the-dashboard-and-mcp)). `mcp_begin_call` is `service_role` only. |
| Auth: `PUT /auth/v1/user` | Change email, password, `user_metadata` | **Account takeover** (set a password or start an email change) | Must be rejected for OAuth tokens: spike check **(d)**. If accepted, use option B. A Custom Access Token Hook cannot block this, and the app cannot intercept requests that go straight to Supabase. |
| Auth: `/auth/v1/user/identities/*` (link / unlink) | Link or unlink OAuth login providers | **Account takeover** (linking an attacker's Google identity) or lockout | Same: check (d). If accepted, use option B. |
| Auth: `/auth/v1/factors` (MFA enrol, unenrol, verify) | Manage MFA | Lock the person out, or weaken MFA | Same: check (d). If accepted, use option B. |
| Auth: OAuth consent & grant endpoints (`approveAuthorization`, `denyAuthorization`, `getUserGrants`, `revokeGrant`) | Approve pending OAuth authorizations; list or revoke grants | **Defeats revocation** (a compromised client could approve new authorizations for attacker-controlled clients that outlive a Revoke in Settings, or revoke other clients) | Same: check (d). If accepted, use option B. |
| Auth: `POST /auth/v1/reauthenticate` | Trigger a reauthentication nonce email | Spam / nuisance, or precursor to sensitive Auth actions | Check (d). Harmless alone if user-update/identities/factors are rejected; record if allowed. |
| Auth: `POST /auth/v1/logout?scope=global` | End all sessions | Signs the person out everywhere. A nuisance, not data loss. | Check (d). If only this one is allowed, record it as an accepted risk. |
| Auth: `GET /auth/v1/user` | Read own profile (email, metadata, linked identities) | Low (email is already in the token) | Accepted |
| Storage API | Whatever bucket policies allow `authenticated` | None today (the app uses no Supabase Storage buckets) | Any future bucket policy must include the same `client_id is null` guard, and the schema test covers `storage.objects` policies too. Check (d) also confirms Storage refuses or scopes OAuth tokens. |
| Realtime | Subscribe to tables per RLS | Same as PostgREST reads | Realtime enforces RLS, so the restrictive policy applies. The app uses no Realtime publication today. |

If check (d) fails for `PUT /auth/v1/user`, `/auth/v1/user/identities/*`, the factor APIs, or the OAuth consent/grant endpoints, **option B is required**. B's tokens are opaque and only `/mcp` accepts them, so this whole class of risk goes away.

---

## 5. Data access and schema changes

### 5.1 How the server reads and writes user data

Today the browser talks to Supabase directly and RLS limits each row to its owner. The MCP server has two options:

1. **Forward the person's OAuth JWT** to Supabase and let RLS apply.
   - It is simple, but the same token then works **directly** against Supabase's REST API from the client.
   - That bypasses the MCP server's validation, quotas and caps. It only exposes the person's own data, but it makes the MCP layer advisory.
2. **Recommended.** The MCP server uses a **service-role** client in `libs/mcp/store.ts`. Every query is built by a `UserStore` bound to the verified `sub`, which always adds `user_id = sub`.
   - Workspace tables get a **restrictive** RLS policy so OAuth tokens cannot be used against them directly.

     ```sql
     create policy "Only app sessions, not OAuth clients" on public.<table>
       as restrictive for all to authenticated
       using ((auth.jwt() ->> 'client_id') is null)
       with check ((auth.jwt() ->> 'client_id') is null);
     ```

   - **Guardrail.** `UserStore` is the only module that imports the service-role client. A lint rule (`no-restricted-imports`) keeps it out of everything else, and tests assert that every query it builds filters by `user_id`.
   - **Explicit `user_id` on inserts.** Every existing table defaults `user_id` to `auth.uid()`, and that is **null under the service role**. `UserStore` therefore sets `user_id: sub` **explicitly on every insert and upsert** (`saved_items`, `collection_items`, `projects`, `project_drafts`). Service-role calls to the project RPCs pass `p_user` ([§5.5](#55-concurrent-edits-between-the-dashboard-and-mcp)). A missing `user_id` fails the `not null` constraint, so it never becomes a row with no owner. Tests assert the explicit value.

Both options are compared in [§10 Q1](#10-open-questions-and-decisions).

### 5.2 Migrations

The migrations are planned here and not written yet, numbered in the delivery order of [§11](#11-delivery-plan). Each is a new file in `supabase/migrations/`, every new table has RLS on, and every migration that creates a table with an `authenticated` policy adds its own restrictive "no OAuth clients" guard.

**`2026xxxx0001_oauth_client_guard.sql`** (delivery step 3) adds the restrictive "no OAuth clients" policy from [§5.1](#51-how-the-server-reads-and-writes-user-data) to the existing workspace tables (`saved_items`, `collections`, `collection_items`, `projects`, `app_follows`). `leads` is the one documented exception, because it is anon-insertable by design ([§4.8](#48-what-else-an-oauth-access-token-can-do)). It also defines the Custom Access Token Hook `public.custom_access_token_hook(event jsonb)` (which adds `<SITE_URL>/mcp` to `aud` when `event->'claims'->>'client_id'` is present), revoking execute from `public`, `anon`, and `authenticated` and granting it only to `supabase_auth_admin`. The site URL is read from a one-row `app_settings` table, or hard-coded per deployment; see [§10 Q2](#10-open-questions-and-decisions). A schema test keeps the guard list complete ([§9.3](#93-database-tests-local-before-merge)).

**`2026xxxx0002_mcp_usage.sql`** (delivery step 4)

```sql
-- Per-user call counters for MCP quotas and the Settings usage display.
create table public.mcp_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null default '',
  class text not null check (class in ('read', 'detail', 'media', 'write')),
  day date not null default (now() at time zone 'utc')::date,
  count integer not null default 0,
  last_used_at timestamptz not null default now(),
  primary key (user_id, class, day, client_id)
);

alter table public.mcp_usage enable row level security;
revoke all on public.mcp_usage from anon, authenticated;
grant select on public.mcp_usage to authenticated;            -- Settings shows "calls today / last used"
create policy "Users read their MCP usage" on public.mcp_usage for select to authenticated
  using (auth.uid() = user_id);
create policy "Block OAuth clients on mcp_usage" on public.mcp_usage as restrictive for all to authenticated
  using ((auth.jwt() ->> 'client_id') is null) with check ((auth.jwt() ->> 'client_id') is null);

-- One round trip per tool call: is the OAuth session alive, and is there quota
-- left in EVERY class this call needs (e.g. get_item with media = {detail, media})?
create function public.mcp_begin_call(
  p_user uuid,
  p_session uuid,
  p_client text,
  p_tool text,
  p_classes text[],        -- 1..4 distinct classes
  p_daily_limits int[]     -- same order as p_classes; 0 = unlimited
) returns table (
  session_active boolean,
  allowed boolean,
  denied_class text,       -- first class over its limit, or null
  used int[],              -- per class, after this call (unchanged when denied)
  resets_at timestamptz    -- next 00:00 UTC
)
language plpgsql security definer set search_path = public, auth as $$ ... $$;

revoke all on function public.mcp_begin_call(uuid, uuid, text, text, text[], int[]) from public, anon, authenticated;
grant execute on function public.mcp_begin_call(uuid, uuid, text, text, text[], int[]) to service_role;
```

What `mcp_begin_call` does, in one transaction:

1. **Session check.** `select exists (select 1 from auth.sessions where id = p_session and user_id = p_user)`. If false, return `session_active = false` and touch nothing.
2. **Lock.** `pg_advisory_xact_lock(hashtextextended('mcp_usage:' || p_user::text, 0))`. This serialises every concurrent call **for that user**, across all clients and classes, until the transaction ends. Calls for different users never wait on each other.
3. **Check every class.** For each class in `p_classes`, sum `count` across **all `client_id`s** for `(p_user, class, today)`. If any sum is already at its limit, return `allowed = false` and `denied_class`, and increment nothing (all or nothing).
4. **Count.** Otherwise upsert one row per class for `(p_user, class, today, p_client)` with `count = count + 1, last_used_at = now()`.

The per-user lock is what makes the per-user daily limit exact. Without it, two calls from different clients could each read "299" and both insert. The per-`client_id` rows exist only so Settings can show usage per connected client. The lock is held for a few milliseconds; per-user concurrency is already bounded by the burst limits.

Rows older than 90 days are deleted by a scheduled `delete … where day < current_date - 90` (pg_cron, or a note for self-hosters).

**`2026xxxx0003_project_field_updates.sql`** (delivery step 4a) adds the `brief_rev` column and the field-level project RPCs from [§5.5](#55-concurrent-edits-between-the-dashboard-and-mcp).

**`2026xxxx0004_project_drafts.sql`** (delivery step 5)

```sql
-- Projects get a composite key so drafts can only belong to their owner's project.
alter table public.projects add constraint projects_id_user_key unique (id, user_id);

create table public.project_drafts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('hook', 'script', 'slideshow')),
  title text not null default '' check (char_length(title) <= 120),
  -- Shape depends on kind; validated by the app (zod) and versioned.
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) <= 65536),
  body_version smallint not null default 1,
  previous_body jsonb check (previous_body is null or pg_column_size(previous_body) <= 65536),
  -- Who wrote it: 'app' or the OAuth client (id + name at the time).
  source text not null default 'app' check (source in ('app', 'mcp')),
  client_id text check (char_length(client_id) <= 200),
  client_name text check (char_length(client_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete cascade
);

create index project_drafts_project on public.project_drafts (project_id, created_at desc);
create index project_drafts_user on public.project_drafts (user_id);

create trigger project_drafts_touch before update on public.project_drafts
for each row execute function public.touch_updated_at();

-- At most 200 drafts per project; a new or changed draft counts as a project update.
create function public.project_drafts_guard() returns trigger ...;   -- raises 'draft_limit' past 200
create function public.touch_project_from_draft() returns trigger ...;
revoke all on function public.project_drafts_guard() from public, anon, authenticated;
revoke all on function public.touch_project_from_draft() from public, anon, authenticated;

alter table public.project_drafts enable row level security;
revoke all on public.project_drafts from anon;
grant select, update (title), delete on public.project_drafts to authenticated;  -- browser renames/deletes
create policy "Users manage their drafts" on public.project_drafts for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Block OAuth clients on project_drafts" on public.project_drafts as restrictive for all to authenticated
  using ((auth.jwt() ->> 'client_id') is null) with check ((auth.jwt() ->> 'client_id') is null);

-- "Undo last change" from the project page. The browser has no update right on
-- body, so undo goes through this function: it swaps body and previous_body for
-- one of the caller's own drafts, from an app session only.
create function public.project_draft_undo(p_draft uuid)
returns public.project_drafts
language plpgsql security definer set search_path = public as $$
declare
  r public.project_drafts;
begin
  if auth.uid() is null or (auth.jwt() ->> 'client_id') is not null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.project_drafts
     set body = previous_body, previous_body = body
   where id = p_draft and user_id = auth.uid() and previous_body is not null
  returning * into r;
  return r;  -- null when nothing matched; the UI reloads and hides Undo
end $$;
revoke all on function public.project_draft_undo(uuid) from public, anon;
grant execute on function public.project_draft_undo(uuid) to authenticated;
```

The bodies swap, so calling undo again re-applies the change. After an undo, the UI shows "Redo" in place of "Undo" until the page reloads, and both call the same function.

Draft body shapes (`body_version = 1`) are defined in `libs/mcp/schemas.ts` and shared with the UI:

```ts
type HookDraftBody      = { hooks: { text: string; angle?: string; referenceItemId?: string }[] };
type ScriptDraftBody    = { format?: string; durationSeconds?: number; caption?: string; referenceItemIds: string[];
                            sections: { label: string; start?: number; end?: number; voiceover?: string; onScreenText?: string; visual?: string }[] };
type SlideshowDraftBody = { platform: "TikTok" | "Instagram"; caption?: string; referenceSlideshowId?: string;
                            slides: { text: string; role: string; note: string; bg: string }[] };
```

`bg` is filled server-side from a fixed palette when the assistant omits it, so rendering is deterministic.

No migration touches `leads` or the shared-collection function.

### 5.3 Catalog access rules

- **Published only.** `getCatalog()` already returns only published content, and the Data API filters drafts and removed items. Tools never call admin endpoints, and `CATALOG_ADMIN_KEY` is never read in `libs/mcp/`.
- **Removed content.**
  - An item, app or slideshow that disappears returns "not found" (tool error).
  - In the person's saved items, collections and references it appears as `{ id, available: false }`, so the assistant can say it is gone without showing old data.
- **Media.**
  - `thumbnailUrl` is the public `${SITE_URL}/api/media/<id>/thumb` path, so it goes through the existing route and its checks.
  - Video is returned only by `get_item` with `include_media: true`. That calls `provider.getMediaUrl(id, "video")` and returns its **signed, short-lived** `{ url, expiresAt }`. The existing `api` provider already requires those links to be on the Data API's own origin.
  - The MCP route cannot use the `/api/media` video redirect because it is cookie-gated. Media calls count against their own quota.
  - Embeds return `embedUrl` (allow-listed by `sanitizeMedia`) and `sourceUrl`.
- **Freshness.** `getCatalog()` uses the 60-second cached fetch, the same as the dashboard. After `/admin` publishes or removes something, MCP sees it within the same revalidation window.

### 5.4 One access check everywhere

`libs/access.ts` exports `getWorkspaceAccess(user) → { allowed: true } | { allowed: false, reason: "signed_out" | "pending" | "subscription_required" }`.

- Today it wraps `hasPilotAccess`.
- It is used by `libs/supabase/middleware.ts` (dashboard), the media route (video), the consent page and `/mcp`.
- A future subscription gate changes one function. The MCP server then returns 403 with a clear message, and the consent page shows the reason.
- Admins have no extra MCP abilities. There are no admin tools.

### 5.5 Concurrent edits between the dashboard and MCP

**The problem today.** `WorkspaceProvider` loads `projects` once when the workspace mounts (`load()`), and it never reloads them except after a failed write. `updateProject()` sends `projectColumns(patch)`, and the callers pass **whole values** built from that in-memory copy:

- the full `brief` object;
- the full `ref_ids`, `ref_uses`, `hook_ids` and `slideshow_ids` arrays.

Suppose a person has a project open while their assistant runs `update_project_brief` or `add_project_references`. The next edit in the browser, even to an unrelated brief field or reference label, writes the stale object back. The assistant's change is **silently lost**.

Three changes fix this. All of them land **before** the write tools ship (delivery step 4a, [§11](#11-delivery-plan)).

**1. Field-level RPCs instead of whole-object writes.** Both the app and MCP use them:

| RPC | Does | Replaces in the app |
|---|---|---|
| `project_set_brief_fields(p_project, p_fields jsonb, p_expected_rev int default null)` | `brief = brief \|\| p_fields` (only the given keys), `brief_rev = brief_rev + 1`. If `p_expected_rev` is given and differs from the current `brief_rev`, nothing is written and it returns `{ conflict: true, brief, brief_rev }`. | `BriefEditor` saves (`updateProject(id, { brief })`) |
| `project_replace_brief(p_project, p_brief jsonb, p_expected_rev int default null)` | Whole-brief replace (MCP `mode: "replace"`) | — |
| `project_add_refs(p_project, p_item_ids text[], p_use text default null)` | Appends missing IDs, keeps order, sets `ref_uses[id]` only for newly added IDs, enforces the 200 cap | `refIds` / `refUses` additions |
| `project_remove_refs(p_project, p_item_ids text[])` | Removes IDs and their `ref_uses` keys | Reference removal |
| `project_set_ref_use(p_project, p_item_id text, p_use text)` | Sets or clears one label | The label `<select>` |
| `project_add_hooks` / `project_remove_hooks`, `project_add_slideshows` / `project_remove_slideshows` | Same pattern for `hook_ids` / `slideshow_ids` | "Use in project" from Hooks and Slideshows |

Scalar fields (`name`, `status`, `format`, `target_app`) keep the plain `update`. A last-writer-wins race on a single scalar is acceptable, because both sides would be setting it on purpose.

**How the RPCs check ownership.** Each browser wrapper is `security definer` with `set search_path = public` (granted to `authenticated`, revoked from `public` and `anon`). It refuses when `auth.uid()` is null or `(auth.jwt() ->> 'client_id')` is not null, and then calls the core function `_project_…_for(auth.uid(), …)`. Every `_project_…_for` function is revoked from `public`, `anon`, and `authenticated` and executable only by `service_role` (and the owning `security definer` wrapper). The MCP `UserStore` calls the `_for` variants with the verified `sub`. Every core function filters `where id = p_project and user_id = p_user` and returns "not found" when no row matches.

**2. Brief conflicts are detected, not overwritten.**

- A new column, `projects.brief_rev int not null default 0`, is bumped **only** by brief changes. Draft saves still bump `updated_at` through `touch_project_from_draft`, but they do not count as brief conflicts.
- `project_set_brief_fields` returns the new `brief_rev` on every successful save, and `WorkspaceProvider` stores it on the local project so subsequent edits from the same tab do not conflict with its own previous save.
- `BriefEditor` saves pass the `brief_rev` they loaded. On `conflict`, the app replaces its local brief with the returned one and shows: "This brief was changed elsewhere (maybe by your assistant). We reloaded it; your last edit wasn't saved." The edit text is kept in a "Restore my edit" toast action.
- MCP's `update_project_brief` does not pass `p_expected_rev`. It merges only the keys it was given.
- **The remaining limit:** a person typing in a field at the exact moment the assistant replaces that same field. The person's next save gets `conflict`; nothing is lost silently.

**3. Refetch on focus and visibility.**

- `WorkspaceProvider` calls `load()` again on `visibilitychange` (to visible) and `window` `focus`, at most once every 15 seconds.
- It tracks a `pendingWrites` ref counter (incremented when a write is enqueued, decremented in `finally`, since `queue.current` is a Promise whose pending state cannot be inspected directly) and **skips** the reload while `pendingWrites.current > 0`, so it never overwrites optimistic local state with a half-written database.
- The project page's `useProjectDrafts` follows the same rule ([§8.1](#81-project-page-drafts)).
- This keeps what the person sees fresh. It is not what prevents lost updates; points 1 and 2 do that.

---

## 6. Rate limits and abuse prevention

### 6.1 Limits (proposed defaults, configurable by env)

| Class | Applies to | Burst | Daily (per user, all clients) |
|---|---|---|---|
| `read` | `search_library`, `list_*`, `get_collection`, `get_project` | 30 / minute | 500 |
| `detail` | `get_item`, `get_slideshow`. This class gates scraping. | 20 / minute | 300 (repeat calls count) |
| `media` | `get_item` with `include_media` | 10 / minute | 100 |
| `write` | all write tools | 10 / minute | 300 |
| unauthenticated | any request to `/mcp` without a valid token, per IP | 60 / minute | — (never stored in Postgres) |

Notes on these limits:

- A call can count in more than one class. `get_item` with media counts in both `detail` and `media`, and both burst limits and both daily quotas must allow it ([§5.2](#52-migrations)).
- **Daily limits** are set by `MCP_LIMIT_<CLASS>_PER_DAY` on every platform, because they are passed to `mcp_begin_call` per call. `0` means unlimited.
- **Burst limits** are configured differently per platform:
  - **Workers:** in `wrangler.jsonc`, fixed per binding; changing one means a redeploy.
  - **Node:** `MCP_LIMIT_<CLASS>_PER_MINUTE` (and `MCP_LIMIT_IP_PER_MINUTE`). These env variables **have no effect on Workers**.

### 6.2 Enforcement on Workers (stateless) and Node

A small `RateLimiter` interface in `libs/mcp/limits.ts` has two layers. Burst limits use whatever the platform offers cheaply. Daily limits always use Postgres.

**Burst on Cloudflare Workers: one binding per class.** A Workers Rate Limiting binding has a fixed `limit` and `period` (10 or 60 seconds) set in `wrangler.jsonc`. A single binding cannot apply different limits to different keys, so there are **five bindings**:

```jsonc
// wrangler.jsonc (MCP burst limits; changing a number needs a redeploy)
"ratelimits": [
  { "name": "MCP_RL_IP",     "namespace_id": "1001", "simple": { "limit": 60, "period": 60 } },
  { "name": "MCP_RL_READ",   "namespace_id": "1002", "simple": { "limit": 30, "period": 60 } },
  { "name": "MCP_RL_DETAIL", "namespace_id": "1003", "simple": { "limit": 20, "period": 60 } },
  { "name": "MCP_RL_MEDIA",  "namespace_id": "1004", "simple": { "limit": 10, "period": 60 } },
  { "name": "MCP_RL_WRITE",  "namespace_id": "1005", "simple": { "limit": 10, "period": 60 } }
]
```

- **Keys.** `MCP_RL_IP` is keyed by `CF-Connecting-IP`. Each class binding is keyed by `user_id`. A call checks the binding for **each** of its classes, so `get_item` with media checks `MCP_RL_DETAIL` and `MCP_RL_MEDIA`. Note that multi-class burst checks on Workers are not all-or-nothing (`detail` can spend a burst token even if `media` denies); that is acceptable for per-minute bursts since the daily Postgres quota is atomic.
- **Access and types.** Bindings are read with `getCloudflareContext().env` from `@opennextjs/cloudflare`, and the five bindings are added to the generated Cloudflare env types (`cloudflare-env.d.ts`).
- **Accuracy.** The bindings count per Cloudflare location and are eventually consistent. That is acceptable for bursts, because the daily quota is the exact bound.
- **Missing bindings.** If any binding is missing (a self-hoster's own Worker without them), the in-memory limiter below is used for that class and a warning is logged once.

**Burst on Node, Vercel and self-hosted: in memory, per process.**

- A token bucket per key lives in a bounded LRU map (for example 10,000 keys) inside `libs/mcp/limits.ts`. Limits come from the `_PER_MINUTE` env variables.
- On a single `next start` process this is exact. On serverless or multi-instance hosts it is **per instance**, so it is best effort. The daily Postgres quota stays the hard bound.
- **There is no database-backed burst limit.** No minute-bucket table is added.
- **Unauthenticated per-IP limits never touch Postgres** on any platform. Writing a row for every anonymous request would let anyone spend database capacity for free. On self-hosted Node the per-IP limit is in memory only. Operators who need more should put a reverse proxy or WAF rate limit in front of `/mcp`; the self-hosting docs say so.
- `MCP_BURST_LIMITS=off` turns off in-memory burst limits, for example in tests.

**Daily (sustained) limits.** These go through Postgres via `mcp_begin_call` ([§5.2](#52-migrations)). Only **authenticated** calls with a verified JWT reach this step. The count is exact (a per-user advisory lock), shared across every isolate and region, and also feeds Settings. The same call checks revocation, so there is one round trip per tool call.

**Order.**

1. Origin check
2. IP burst limit: binding or in memory, no database
3. JWT verification: local JWKS, no database
4. Access check
5. Per-user burst limit for each of the call's classes
6. `mcp_begin_call` (session plus all classes' daily quotas)
7. Tool

  `tools/list`, `initialize` and `server/discover` skip the per-user quota but still need a valid token.

### 6.3 No bulk export

- **Depth caps.** No tool returns more than 20 catalog items per page. No query can be paged past **100** results (`list_apps` 200). Past that, `truncated: true` comes with "Narrow your search".
- **No match-all search.** `search_library` requires a query or a filter. An empty query with no filters is a validation error, so "list the whole catalog" is not possible.
- **Short summaries.** List results never include breakdowns, transcripts or media links. Full detail only comes one item at a time through `get_item` and `get_slideshow`, which are capped per day.
- **Cursors don't extend reach.** Cursors are unsigned. The server re-validates the offset against the depth cap and the query hash on every call ([§3.1](#31-conventions)), so editing a cursor reaches nothing the caps don't already allow.
- **No bulk IDs.** No tool returns every item ID; `list_apps` returns counts, not item lists.
- **Monitoring.** Daily usage per user and client is visible to operators in `mcp_usage`. Persistent high `detail` use is a signal for review. That is an operational process, not part of this build.

**Accepted residual risk.** With 500 `read` calls a day at 20 results per page, one account can see up to about **10,000 item summaries a day**:

- **What a summary holds:** ID, app, platform, format, date, hook line, caption and thumbnail link.
- **What that means:** a determined account could, over days and by varying queries and filters, enumerate most of the catalog at summary level. The depth cap of 100 per query only slows this down.
- **Why it's accepted:**
  - Breakdowns, transcripts and video, which make up the curated value, stay limited to 300 details and 100 media links a day.
  - The same person can already browse those summaries in the dashboard.
  - Accounts are gated by `getWorkspaceAccess`, so mass account creation does not multiply the quota.
- **Lowering it further:** reduce `MCP_LIMIT_READ_PER_DAY` or the page size. [§10 Q4](#10-open-questions-and-decisions) asks whether these numbers are right.

---

## 7. Error handling

Errors are reported at three levels. Each failure has one home:

| Situation | Level | Response |
|---|---|---|
| No or invalid or expired token, wrong `aud`, not an OAuth token, revoked session | HTTP | **401** `WWW-Authenticate: Bearer resource_metadata="<SITE_URL>/.well-known/oauth-protected-resource/mcp"` (+ `error="invalid_token"` when a token was sent). JSON body `{ error }`. |
| Valid token but no workspace access (pending or subscription) | HTTP | **403** `{ error: "access_denied", message: "Your Feectory account doesn't have workspace access yet." }` |
| Bad `Origin` | HTTP | **403** |
| GET or DELETE on `/mcp` | HTTP | **405** `Allow: POST` |
| Unauthenticated per-IP burst exceeded | HTTP | **429** `Retry-After: <s>` |
| MCP disabled (`MCP_ENABLED` unset) | HTTP | **404** |
| Malformed or out-of-range pagination cursor | Tool result `isError: true` | `invalid_cursor`: "That page link is no longer valid; run the search again." |
| Malformed JSON, not JSON-RPC, header mismatch, unsupported protocol version | HTTP 400 + JSON-RPC error | `-32700` / `-32600` / `-32020` / the SDK's version error (as the SDK emits them) |
| Unknown method or unknown tool | JSON-RPC | `-32601` / `-32602` (`Unknown tool`) |
| Tool input fails schema validation | **Tool result** `isError: true` | "`limit` must be at most 20." This follows the 2025-11-25 guidance that input validation errors are tool execution errors, so the model can correct itself. |
| Per-user burst or daily quota exceeded | **Tool result** `isError: true` | "You've reached today's limit for item details (300). It resets at 00:00 UTC (in 5 h)." Also `structuredContent: { error: "rate_limited", class, resetsAt }`. The model can explain this to the person; an HTTP 429 mid-conversation usually surfaces as a generic failure. |
| Not found: unknown, unpublished or removed item, app or slideshow; a project or collection that isn't the user's | Tool result `isError: true` | "No published item with that ID." The same message for someone else's project as for a missing one, so IDs can't be probed. |
| Write limits: draft cap, project cap, brief too large | Tool result `isError: true` | Explains the limit and what to do |
| Catalog provider down or timing out (Data API) | Tool result `isError: true` | "The Library is unavailable right now. Try again in a minute." Logged with provider name, without the key. |
| `getMediaUrl` fails | Partial success | Item returned with `media.video: null` and a `warnings` entry. The rest of the item still has value. |
| Database or RPC failure | Tool result `isError: true`, logged | "Couldn't save that. Nothing was changed." Writes are single statements or RPCs, so there are no partial writes. |
| Unexpected exception | JSON-RPC `-32603` | Generic message. Details only in logs. |

All errors are produced by `libs/mcp/errors.ts` (`toolError(code, message, data?)`) so messages stay consistent and testable.

---

## 8. UI and documentation

### 8.1 Project page: drafts

- **Placement.** `ProjectDetail.tsx` currently renders, in order:
  1. the header (name, status, actions);
  2. the full-width **References** section;
  3. a row with **`BriefEditor`** and the **`ProjectAssets`** placeholder side by side.

  The new `components/dashboard/projects/ProjectDrafts.tsx` is a **full-width section after that brief row**, so the order becomes header → References → Brief + Assets → **Drafts**. It sits next to the brief it was written from without pushing References down. `ProjectAssets` ("File uploads are coming soon") is **kept unchanged**. Drafts are not uploads, and replacing that placeholder is a separate decision ([§10 Q12](#10-open-questions-and-decisions)).
- **Section content.**
  - Tabs **Hooks / Scripts / Slideshows** with counts. It is empty when there are none, with one line: "Drafts your assistant saves appear here."
  - Each draft card shows title, kind, a source badge ("From Claude", using `client_name`, or "You"), relative time, **Copy** (plain text), **Rename** and **Delete** (with `ConfirmDialog`). If `previous_body` exists, it also shows **Undo last change**, which calls the `project_draft_undo` RPC ([§5.2](#52-migrations)). The browser cannot update `body` directly.
- **Kinds.**
  - **Hook drafts**: a list of lines with their angle and an optional reference chip linking to the item.
  - **Script drafts**: a timeline table (label · time · voiceover · on-screen text · visual), reusing `Timeline` styling, plus the caption.
  - **Slideshow drafts** render from the structured slides with no model or image service.
    - Extract the slide visual from `SlideshowViewer.tsx` into a presentational `components/dashboard/slideshows/SlideFrame.tsx` (9:16 card, `bg` colour, slide text, role tag). `SlideshowViewer` and the new `SlideshowDraftViewer` (a modal with prev/next, thumbnail strip, notes and keyboard navigation, the same as the catalog viewer) both use it.
    - The card thumbnail is the fanned cover, like `SlideshowsView`.
- **Loading.**
  - Drafts are **not** added to `WorkspaceProvider`'s global load, so other pages stay light.
  - A `useProjectDrafts(projectId)` hook reads `project_drafts` with the browser session (RLS; the restrictive policy allows app sessions) when the project page opens. It **refetches on window focus and on `visibilitychange`**, with the same 15-second throttle and the same skip-while-writing rule as `WorkspaceProvider` ([§5.5](#55-concurrent-edits-between-the-dashboard-and-mcp)), so a draft saved from the assistant appears when the person switches back.
  - The project itself (brief and references) is refreshed by `WorkspaceProvider`'s own focus/visibility reload. Brief and reference edits on this page go through the field-level RPCs in [§5.5](#55-concurrent-edits-between-the-dashboard-and-mcp), so they never write back a stale copy over what the assistant saved.
  - Renames and deletes use the same optimistic-then-reload pattern as `WorkspaceProvider.write`.
- **Project list.** `ProjectsView` cards show a small "3 drafts" count.

### 8.2 Settings → Connections

Replace the sample **AI assistants** section in `ConnectionsView.tsx` and remove `AI_ASSISTANTS` and its fake keys from `settings-data.ts`. The new sections:

1. **"Use Feectory from your assistant".**
   - The existing copy box shows the real `${SITE_URL}/mcp`, from a server prop so it is not hard-coded.
   - If MCP is disabled (self-hosted without config), the card explains which settings turn it on and links to the docs.
2. **Setup tabs.** Claude (web and desktop), Claude Code, ChatGPT, Codex and Gemini. Each tab has numbered steps and a copyable command or config. The content lives in `libs/dashboard/mcp-setup.ts` as data so it is easy to update and test. Provisional steps, to verify during E2E:
   - **Claude (web/desktop):** Settings → Connectors → Add custom connector → paste URL → Connect → approve in Feectory.
   - **Claude Code:** `claude mcp add --transport http feectory <SITE_URL>/mcp`, then `/mcp` → authenticate.
   - **ChatGPT:** Settings → Apps & Connectors (developer mode where required) → create a connector with the URL and OAuth → approve.
   - **Codex:** `codex mcp add feectory --url <SITE_URL>/mcp`, then `codex mcp login feectory`. Or `[mcp_servers.feectory] url = "…"` in `~/.codex/config.toml`.
   - **Gemini CLI:** in `~/.gemini/settings.json`, `"mcpServers": { "feectory": { "httpUrl": "<SITE_URL>/mcp" } }`, then `/mcp auth feectory`. The Gemini app is covered only if it supports custom remote connectors at implementation time; see [§10 Q7](#10-open-questions-and-decisions).
3. **Connected clients.** `ConnectedClients.tsx`:
   - The list comes from `getUserGrants()`. Each row shows client name, "Connected Nov 3", "Last used 2 h ago · 41 calls today" (from `mcp_usage`) and **Revoke** with confirmation ("{name} will lose access right away").
   - Empty state: "No assistants connected yet."
   - Usage against today's limits is shown as small meters (`UsageStat` style).
4. **Content sources** and **Workspace tools** keep their current state for now. They are outside this phase.

### 8.3 Documentation

- **`docs/mcp.md`** (user and self-hoster guide): what the tools do, per-assistant setup, limits, privacy (what an assistant can see), revoking, and troubleshooting (401 loops, non-pilot account, rate limits).
- **README:**
  - Change the "Your AI agents *(coming soon)*" row to available.
  - Add an "MCP server" subsection under *How it fits together*.
  - Add self-hosting steps:
    - enable the Supabase OAuth server, set the consent path and enable DCR;
    - switch to asymmetric keys and add the access token hook;
    - add `<SITE_URL>/api/auth/callback?next=**` to Supabase's Redirect URLs;
    - set `MCP_ENABLED`, an explicit `https` `SITE_URL` and `SUPABASE_SERVICE_ROLE_KEY`;
    - optionally add the five Workers rate-limit bindings, or a proxy rate limit on Node.
- **`.env.example`:** new variables with comments, and a note that the `_PER_MINUTE` variables apply to Node only.
- **`wrangler.jsonc`:** the five `ratelimits` bindings from [§6.2](#62-enforcement-on-workers-stateless-and-node).
- **`SECURITY.md`:** add `/mcp` and `/oauth/consent` to scope.

---

## 9. Testing strategy

### 9.1 Unit tests (`node:test`, offline, in CI)

All of these sit under `tests/libs/mcp/` and mirror the source paths.

| Module | What to test |
|---|---|
| `catalog-queries` | Search scoring and filters over the demo catalog; a search with no query and no filters is rejected; page size and depth caps; `truncated`; stable ordering; removed IDs → not found |
| `cursor` | Round trip; malformed cursor → `invalid_cursor`; offset at or past the depth cap rejected; negative or non-integer offset rejected; a cursor from another query rejected |
| `config` | MCP is off unless `SITE_URL` is explicit, absolute and `https` (or local `http` in development) and `MCP_ENABLED=true`; never falls back to the SEO default |
| `schemas` | Every tool's input limits (lengths, counts, enums); draft bodies; mention sanitising in briefs |
| `auth` | Uses a local `jose` key pair and JWKS. Accepts a valid OAuth token. Rejects missing `client_id`, wrong `iss` or `aud`, expired tokens, HS256 and `alg: none`. Builds the exact `WWW-Authenticate` header. |
| `metadata` | Protected resource document from env; trailing slash and canonical URL handling |
| `limits` | Class mapping per tool (`get_item` + media → `[detail, media]`); a class picks its own binding; a missing binding falls back to memory; the in-memory bucket refills and evicts with the LRU bound; unauthenticated limits never call the database; daily limiter passes all classes in one fake RPC call; quota exceeded becomes a tool error with `denied_class` and `resetsAt` |
| `tools/*` | Each handler with a fake `UserStore` and the demo catalog. Covers results; `{ available: false }` for unpublished saved items; no share tokens; `hasBreakdown: false` gives `breakdown: null`; field mapping (`why` → `whyItWorks`, `segments` → `structure` without `short`, no `hookAccent`); `thumbnailUrl` only with a `thumb` variant; media success and failure; `target_app` initial and colour derivation; writes call the store with the right user and shape; draft replace keeps `previous_body` |
| `store` | Built against a fake Supabase query builder. **Every** query includes `user_id = sub`; **every** insert and upsert sets `user_id` explicitly; project changes use the `_for` RPCs, never whole-column updates; the service-role client is never used without a user |
| `WorkspaceProvider` logic (extracted to `libs/dashboard/workspace-writes.ts`) | Brief saves send only changed keys and the loaded `brief_rev`; a `conflict` result replaces local state; reference changes call add/remove RPCs; focus reload is throttled and skipped while writes are pending |
| `errors` | Mapping table in [§7](#7-error-handling) |
| `access` | `getWorkspaceAccess` reasons (extends `tests/libs/pilot-access.test.ts`) |
| `safe-redirect` | `next` allow-list: rejects other origins, `//evil`, `/\evil` and encoded tricks |
| `mcp-setup` | Every assistant has steps and the URL is substituted |

### 9.2 Integration tests (in CI, still offline)

`tests/libs/mcp/http.test.ts` calls `handleMcpRequest(new Request(...), deps)` with the **real SDK transport** and fake dependencies (catalog, store, limiter, JWKS). It covers:

- No token → 401 with challenge.
- Bad origin → 403.
- GET → 405.
- `initialize` → `tools/list` (names, annotations, schemas) → `tools/call` for every tool.
- Validation error → `isError`.
- Quota exceeded → `isError` with `rate_limited`.
- Revoked session → 401.
- Non-pilot user → 403.
- A 2026-07-28-style request (no `initialize`, `_meta` on the request), once the SDK supports it.

### 9.3 Database tests (local, before merge)

- `supabase test db` (pgTAP) in `supabase/tests/`:
  - RLS on `project_drafts`; the draft cap trigger; composite FK blocks drafts on another user's project.
  - The restrictive OAuth policy: a JWT with `client_id` sees nothing, a normal session works.
  - **Guard completeness (schema test).** Query `pg_policies` and `pg_class` for every table in `public` (and `storage.objects`) that has RLS enabled and at least one policy granting `authenticated`. Assert each one also has a `RESTRICTIVE` policy whose `qual` contains `auth.jwt() ->> 'client_id'` and `is null`, with an explicit allow-list for documented exceptions (`leads`). A new table added without the guard fails this test.
  - **Function grants.** Every non-trigger function (`prorettype <> 'trigger'::regtype`) in `public` executable by `authenticated` is on an allow-list (`get_shared_collection`, the `project_*` wrappers, `project_draft_undo`). Trigger functions (`touch_updated_at`, `touch_collection_from_item`, `project_drafts_guard`, `touch_project_from_draft`) are excluded from the allow-list (and new trigger functions plus `custom_access_token_hook` explicitly revoke execute from `public`, `anon`, and `authenticated`, with `custom_access_token_hook` granted only to `supabase_auth_admin`). Each browser wrapper raises for a JWT with `client_id`.
  - `mcp_begin_call`:
    - concurrent calls for one user from **two different `client_id`s** never exceed the daily limit (two sessions racing at limit − 1);
    - a multi-class call is all-or-nothing;
    - a missing session gives `session_active = false` and no increment.
  - Project RPCs:
    - browser wrappers succeed with an app session (`authenticated` without `client_id`) and fail with an OAuth-client JWT;
    - `project_set_brief_fields` merges keys, returns the incremented `brief_rev`, and rejects a stale `p_expected_rev`;
    - `project_add_refs` is idempotent and respects the 200 cap;
    - a draft insert bumps `updated_at` but not `brief_rev`;
    - `_for` variants are not executable by `authenticated`.
  - `project_draft_undo`: swaps the bodies; refuses other users' drafts and OAuth-client JWTs.
- These need a local Supabase, so they run locally and are listed in the PR checklist. Adding a Supabase service to CI is a later step.

### 9.4 Manual end-to-end matrix

Run on a **preview deployment** on Workers (`pnpm cf:deploy` to a preview Worker with its own Supabase project) and once on `next start`. OAuth needs a public HTTPS URL; for local runs, use a tunnel and set Supabase `jwt_issuer` to match.

| Client | Flows |
|---|---|
| MCP Inspector | Discovery, DCR, consent, every tool, error cases, CORS |
| Claude web and desktop (custom connector) | Connect, consent and deny, search → get item → save item → create project → save slideshow draft → see it on the project page |
| Claude Code | Same, plus token refresh after more than 1 hour |
| ChatGPT (connector or developer mode) | Connect, read tools, write tools with confirmation, `search`/`fetch` expectations ([§10 Q5](#10-open-questions-and-decisions)) |
| Codex CLI | `mcp add` / `mcp login`, read and write |
| Gemini CLI (and the Gemini app if supported) | `/mcp auth`, read and write |

Also check in every client:

- **Revoke** in Settings → the next call fails within one call.
- **Concurrent edit (no lost update).**
  1. Open the project page in the browser.
  2. From the assistant, run `update_project_brief` (change `goal`) and `add_project_references`.
  3. **Without reloading**, edit the brief's `cta` and change a reference label in the browser.
  4. Reload: the assistant's `goal` and new references are still there, along with the browser's edits.
  5. Repeat with the browser editing `goal` itself: the browser shows the conflict message and nothing is silently lost.
  6. Switch away from the tab and back: the assistant's changes and new drafts appear without a manual reload.
- **Token reach outside `/mcp`.** With a real OAuth-client access token and the anon key, call:
  - PostgREST `select` and `delete` on `projects` → denied by RLS;
  - `PUT /auth/v1/user`, `/auth/v1/user/identities/*`, `/auth/v1/factors`, and Supabase's OAuth consent/grant endpoints (`approveAuthorization`, `getUserGrants`, `revokeGrant`) → must be rejected ([§4.8](#48-what-else-an-oauth-access-token-can-do));
  - the Storage list API → must be rejected or return nothing.
- **Non-pilot account** → consent explains, and the client gets `access_denied`.
- **Rate limit** → the model shows the reset time.
- **Unpublishing an item in `/admin`** → `get_item` says not found within about 60 seconds, and saved-item lists show it as unavailable.
- **Self-hosted demo catalog** works end to end.

---

## 10. Open questions and decisions

Please confirm or choose. The recommendation is listed first.

1. **User data access.**
   - **Recommended:** service-role `UserStore` plus restrictive RLS that blocks OAuth tokens on workspace tables. This adds a new secret, `SUPABASE_SERVICE_ROLE_KEY`.
   - **Alternative:** forward the OAuth JWT and rely on RLS. No new secret, but the token also works directly against Supabase for the person's own data, outside MCP limits.
2. **Audience binding.**
   - **Recommended:** a Custom Access Token Hook that adds `<SITE_URL>/mcp` to `aud` for OAuth tokens, verified in the spike, with the URL configured per deployment.
   - **Alternative:** accept `aud = "authenticated"` plus `client_id` until Supabase supports `resource`. This is a known gap against the spec's audience MUST.
3. **Authorization server.**
   - **Recommended:** Supabase OAuth 2.1 server (beta), with DCR enabled.
   - **Alternative:** custom OAuth server ([Appendix A](#appendix-a-custom-oauth-server-fallback)), for CIMD, custom scopes and full control, at the cost of more security-critical code.
   - Also: should the hosted app use a Supabase **custom domain** (e.g. `auth.feectory.com`) so the authorization server URL clients show is on Feectory's domain?
4. **Rate-limit numbers** in [§6.1](#61-limits-proposed-defaults-configurable-by-env). Are 300 item details per day and 100 media links per day right for real use? Should limits differ by plan later?
5. **ChatGPT compatibility tools.** Some ChatGPT surfaces (deep research and company knowledge) only call tools named `search` and `fetch` with a fixed shape. Add those two as thin aliases of `search_library` and `get_item` (same quotas), or support only developer-mode connectors at first?
6. **Protocol baseline.** Ship on 2025-11-25 (stateless, broadly supported) and add 2026-07-28 support with the SDK, or wait for SDK support of 2026-07-28 before launch?
7. **Gemini.** Gemini CLI is supported. Is the Gemini app (consumer) a launch requirement if it doesn't support custom remote MCP connectors with OAuth at implementation time?
8. **"Hooks" in write tools.** This design reads "save hooks" as **written hook lines** (`save_hook_draft`), plus attaching catalog hook clips through `add_project_references.hook_ids`. Is that the intended meaning?
9. **Drafts edited in the app.** In this phase drafts are read-only in the UI, apart from rename, delete and undo. Should people be able to edit draft text in the app now, or later?
10. **Read-only connections.** Supabase has no custom scopes, so every connection can read and write. Is that acceptable for launch, or should the consent page offer a "read-only" checkbox, stored per `(user, client_id)` and enforced by the server?
11. **Video links.** Should `get_item` return signed video links at all, or only thumbnails and the platform `sourceUrl`? Leaving video out reduces scraping risk further.
12. **`ProjectAssets` placeholder.** Keep it next to the brief and add Drafts as a new full-width section (this design), or replace the "uploads coming soon" panel with Drafts until uploads exist?
13. **Field-level project RPCs in the app.** [§5.5](#55-concurrent-edits-between-the-dashboard-and-mcp) changes how the existing dashboard saves briefs and references, not only MCP. Confirm that this refactor of `WorkspaceProvider` belongs in this project, ahead of the write tools.

---

## 11. Delivery plan

Each step is a focused PR. No code is written until this document is approved.

1. **Spike (throwaway branch).**
   - Enable the Supabase OAuth server on a test project and build a bare consent page.
   - Connect Claude, ChatGPT, Codex and Gemini CLI to a stub `/mcp` with one tool.
   - Confirm DCR, the token claims, the hook's `aud` (and that normal sessions and PostgREST still work), `getUserGrants`/`revokeGrant`, session check after revoke, and the bundle size on Workers.
   - Run check **(d)** from [§4.1](#41-options): an OAuth-client token against `PUT /auth/v1/user`, `/auth/v1/user/identities/*`, `/auth/v1/factors`, Supabase's OAuth consent/grant endpoints (`approveAuthorization`, `denyAuthorization`, `getUserGrants`, `revokeGrant`), `POST /auth/v1/reauthenticate`, `POST /auth/v1/logout?scope=global`, and the Storage API. If user-update, identity linking/unlinking, MFA factors, or the OAuth consent/grant endpoints accept it, option B is required.
   - Confirm consent redirects to loopback and custom-scheme `redirect_uri`s work from a server action's `redirect()`, or switch to the client-side fallback.
   - Confirm the five Workers rate-limit bindings work through `getCloudflareContext()` in an OpenNext build.
   - Report back, then choose option A or B.
2. **Access and sign-in plumbing.**
   - `libs/access.ts`, `libs/mcp/config.ts` (fail-closed `SITE_URL`).
   - Sign-in `next` support: page, callback route, `safe-redirect`, and the Supabase redirect allow-list.
   - Middleware matcher changes. Tests.
3. **OAuth.** Consent page with approve-time re-checks, protected resource metadata, token verification, the hook migration, the OAuth-guard migration and its schema test, and docs.
4. **MCP core.** Route, SDK wiring, read tools, catalog queries, caps, errors, `mcp_usage` + `mcp_begin_call`, per-class burst bindings and the in-memory limiter. Tests.

   **4a. Project field-level writes (before any write tool).**
   - The `brief_rev` column and the `project_*` RPCs.
   - `WorkspaceProvider` moves to the RPCs and gains the focus and visibility reload.
   - Tests, and the concurrent-edit E2E case on the dashboard alone.
5. **Write tools.** The `project_drafts` migration (including `project_draft_undo`), store writes through the `_for` RPCs, write tools. Tests.
6. **Project page.** Drafts section, `SlideFrame` extraction, slideshow draft viewer.
7. **Settings.** Setup tabs, connected clients and revoke, usage. Remove sample assistant data.
8. **Docs and E2E.** `docs/mcp.md`, README and `.env.example`, then the full E2E matrix on a preview deployment.

---

## Appendix A: custom OAuth server (fallback)

Use this only if the spike rules out the Supabase OAuth server.

- **Endpoints** (in the app):
  - `/.well-known/oauth-authorization-server` (issuer = `SITE_URL`)
  - `/oauth/register` (DCR, RFC 7591)
  - `/oauth/authorize` (same consent page)
  - `/oauth/token` (authorization_code + PKCE S256 only; refresh_token)
  - `/oauth/revoke` (RFC 7009)
- **CIMD.** Supported (`client_id_metadata_document_supported: true`):
  - The document is fetched over HTTPS only, with a timeout, a 5 KB size cap and a cache.
  - `global_fetch_strictly_public` already blocks private addresses on Workers. On Node, also refuse private IPs.
  - `client_id` must equal the document URL.
- **Tokens.**
  - Opaque random 256-bit values, base64url, prefixed `fct_at_` / `fct_rt_`. Only the **SHA-256 hash** is stored.
  - Access tokens last 1 hour. Refresh tokens last 30 days, rotate on every use, and **reuse detection** revokes the whole family.
  - Tokens are bound to `resource = <SITE_URL>/mcp` and to scopes `feectory:read feectory:write`. A missing scope gives 403 `insufficient_scope` for step-up.
- **Tables** (service-role only; RLS on with no `authenticated` policies, except a select view for Settings):
  - `oauth_clients (client_id pk, kind dcr|cimd, metadata jsonb, created_at, last_seen_at)`
  - `oauth_codes (code_hash pk, client_id, user_id, redirect_uri, code_challenge, scope, resource, expires_at ≤ 60 s, used_at)`
  - `oauth_grants (id, user_id, client_id, scopes, created_at, last_used_at, revoked_at)`, unique on `(user_id, client_id)`
  - `oauth_tokens (token_hash pk, grant_id, kind access|refresh, family_id, expires_at, revoked_at)`
- **Verification.** One indexed lookup by hash per call, combined with the quota RPC. Revocation is immediate.
- **Settings.** Lists `oauth_grants`. Revoke sets `revoked_at` and revokes all tokens for the grant.
- **Cost.** Roughly two or three more PRs, plus a dedicated security review of the OAuth endpoints.
