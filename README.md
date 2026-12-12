<p align="center">
  <a href="https://feectory.com" target="_blank">
    <img alt="Feectory logo" src="public/logo.svg" height="72" />
  </a>
</p>

<h1 align="center">Feectory</h1>

<p align="center">
  <strong>The open-source, agentic content tool for app marketing</strong>
</p>

<p align="center">
  Study the ads and organic posts going viral for top consumer apps on TikTok, Instagram, Meta and YouTube, each one broken down so you see why it works.
  Save the hooks and formats you like, plan around them, and let the AI you already pay for, like Claude or Codex, turn them into your app's next viral post.
</p>

<p align="center">
  <a href="https://github.com/feectoryhq/feectory/actions/workflows/checks.yml"><img alt="Checks" src="https://github.com/feectoryhq/feectory/actions/workflows/checks.yml/badge.svg" /></a>
  <a href="LICENSE"><img alt="Licence: AGPL-3.0" src="https://img.shields.io/badge/licence-AGPL--3.0-5B5BD6.svg" /></a>
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-17171C.svg?logo=nextdotjs" />
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6.svg?logo=typescript&logoColor=white" />
</p>

<p align="center">
  <a href="https://feectory.com"><strong>Website</strong></a>
  ·
  <a href="https://feectory.com/#waitlist"><strong>Join the waitlist</strong></a>
  ·
  <a href="#-run-it-yourself"><strong>Run it yourself</strong></a>
  ·
  <a href="CONTRIBUTING.md"><strong>Contribute</strong></a>
</p>

<p align="center"><strong>Studies content from</strong></p>
<p align="center">
  <img alt="TikTok" src="https://cdn.simpleicons.org/tiktok" width="28" />&nbsp;&nbsp;
  <img alt="Instagram" src="https://cdn.simpleicons.org/instagram" width="28" />&nbsp;&nbsp;
  <img alt="Meta" src="https://cdn.simpleicons.org/meta" width="28" />&nbsp;&nbsp;
  <img alt="YouTube" src="https://cdn.simpleicons.org/youtube" width="28" />
</p>

<br />

## ✨ Features

| | What you can do |
|---|---|
| **📚 Library** | Ads and organic posts in one feed. Filter by platform, format, app and collection; open any item to play it, read why it works and step through its structure. |
| **🧩 Apps** | Browse apps by category, follow the ones you compete with, and see every ad, organic post and slideshow each one runs. |
| **🔖 Collections** | Save examples into collections and share them with a read-only link. |
| **📁 Projects** | Start from a brief and keep the examples you're using as references next to it. |
| **⚡ Hooks** | Short openers, 3 to 5 seconds, to pick from and stitch onto your own app demo. |
| **🖼️ Slideshows** | Photo carousels, slide by slide, to study their pacing. |
| **🤖 Your AI agents** | Connect Claude, ChatGPT, Codex or Gemini with your own subscription through Feectory's MCP server. Your assistant can search the Library, read breakdowns, and save briefs, hooks, scripts and slideshows to your projects. See [docs/mcp.md](docs/mcp.md). |

Saves, collections, projects and followed apps are stored per user, with row-level security limiting every row to its owner.

## ☁️ Feectory hosted vs. self-hosted

This repository is the Feectory app itself. What isn't open is the curated catalog behind [feectory.com](https://feectory.com) and the tools used to build it.

| | **Feectory hosted** | **Self-hosted (this repo)** |
|---|---|---|
| **Library content** | The curated catalog of real ads and organic posts, maintained by the Feectory team | Fictional demo data out of the box, or your own catalog through a [Data API](#bring-your-own-catalog) |
| **Media** | Hosted video, thumbnails and platform embeds | Whatever your Data API serves; demo items show coloured cards |
| **Access** | Invite-only pilot; [join the waitlist](https://feectory.com/#waitlist) | Anyone you list in `PILOT_EMAILS` or `ADMIN_EMAILS`; billing is off unless you [add Stripe keys](#billing-with-stripe-optional) |
| **Accounts and data** | Hosted by Feectory | Your own Supabase project; your data stays with you |
| **Updates** | Automatic | Pull new versions and apply migrations yourself |
| **Cost** | See [feectory.com](https://feectory.com) | Free (AGPL-3.0); you pay for your own hosting and Supabase |
| **Source code** | This repository | Fork and change it freely under the AGPL |

## 🧱 How it fits together

```mermaid
flowchart LR
  user([Browser]) --> app["Feectory app<br/>Next.js"]
  app -- "sign-in, saves, collections, projects" --> supabase[("Supabase<br/>Auth + Postgres")]
  app -- "CATALOG_PROVIDER" --> catalog{Catalog}
  catalog -- demo --> demo["Fictional demo data<br/>libs/catalog/demo"]
  catalog -- api --> api["Data API<br/>Feectory's or your own"]
```

The app reads library content only through a `CatalogProvider` (`libs/catalog/types.ts`), loaded once on the server by the dashboard layout. `CATALOG_PROVIDER` picks the source:

- `demo` (default): the fictional catalog in `libs/catalog/demo/`.
- `empty`: no content at all, useful for checking empty states.
- `api`: a Data API over HTTP (`libs/catalog/api.ts`), set with `CATALOG_API_URL` and `CATALOG_API_KEY`. The key is only used on the server.

Hosted media always goes through `/api/media/<item>/<variant>`, which checks access and redirects to a short-lived signed link from the provider. Video needs a signed-in user with workspace access (the pilot list or, with billing on, a working plan); thumbnails and posters are public so shared collections can show them.

### MCP server

`/mcp` is a remote MCP server (stateless Streamable HTTP) for assistants. People connect with their Feectory account:

- **Sign-in.** Supabase Auth's OAuth 2.1 server signs them in, and `/oauth/consent` asks them to approve the assistant.
- **Tokens.** Each request's token is verified against Supabase's JWKS. Tokens issued to OAuth clients are blocked from the workspace tables by RLS, so assistants reach user data only through the server's own validated, rate-limited tools (`libs/mcp/`).
- **Catalog.** The server reads the catalog through the same `CatalogProvider`, so self-hosted catalogs work unchanged.
- **Docs.** Setup, tools, limits and self-hosting are in [docs/mcp.md](docs/mcp.md).

### Bring your own catalog

Any service that implements these two endpoints can feed the app. Both take `Authorization: Bearer <CATALOG_API_KEY>`.

| Endpoint | Returns |
|---|---|
| `GET /v1/catalog` | `{ "version": 1, "apps": [], "appGroups": [], "items": [], "slideshows": [], "hooks": [], "appNotes": {}, "itemNotes": {} }`, shaped like the `Catalog` type in `libs/catalog/types.ts` |
| `GET /v1/media/<itemId>/<video\|thumb\|poster>` | `{ "url": "…", "expiresAt": "<ISO date>" }`: a short-lived link on the API's own origin, or `404` |

The app refreshes the catalog every 60 seconds and drops malformed entries instead of failing.

### Curating in `/admin`

With `CATALOG_ADMIN_KEY` set, people listed in `ADMIN_EMAILS` get an `/admin` section to add apps and items, upload videos, write the "why it works" breakdown, publish, and remove content (one item, or everything from an app or advertiser), with every change in an audit log. Everyone else gets a 404, and every server action checks again.

`/admin` talks to the Data API's admin endpoints (`/admin/v1/*`) with the admin key and the signed-in admin's email. Videos go from the browser straight to the Data API through short-lived signed upload links, so they never pass through the app's server. Without `CATALOG_ADMIN_KEY`, `/admin` doesn't exist. The endpoints `/admin` uses are typed in `libs/admin/types.ts`.

## 🚀 Run it yourself

You need Node 24 (see `.nvmrc`), pnpm and a [Supabase](https://supabase.com) project.

```sh
nvm use
pnpm install
cp .env.example .env.local   # then fill it in
pnpm dev
```

Open `/signin` to log in. Only addresses listed in `PILOT_EMAILS` or `ADMIN_EMAILS` can open the workspace; anyone else sees a pending-access screen. Library, Collections and Projects accept `?preview=empty` or `?preview=loading` to review their empty and loading states.

### Supabase setup

1. Apply the database migrations with the [Supabase CLI](https://supabase.com/docs/guides/cli). Your project ref is in the Supabase dashboard URL (`/project/<ref>`):

   ```sh
   supabase login
   supabase init      # creates supabase/config.toml; keeps the existing migrations
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

   This creates the per-user workspace tables, the collection share-link function, the waitlist table, the billing tables (unused while billing is off), and what the MCP server needs: the OAuth-client guard, usage counters, field-level project updates and project drafts. `supabase test db` runs the database tests in `supabase/tests/` against a local Supabase.
2. In Supabase Auth, add your local and production `/api/auth/callback` URLs as allowed redirects and configure email delivery.
3. For sign-in links, set the **Magic Link** email template link to `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">Sign in</a>`. If new users sign up through email, use the same link in **Confirm Signup** with `type=signup`.
4. Google sign-in is optional: enable the Google provider in Supabase and set `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=true`.
5. For the MCP server (optional), see [docs/mcp.md](docs/mcp.md#self-hosting). In short:
   - enable Supabase's OAuth 2.1 server, with `/oauth/consent` as the authorization path and dynamic registration on;
   - switch to asymmetric JWT keys and enable the access token hook;
   - add `<SITE_URL>/api/auth/callback**` to the Redirect URLs;
   - set `MCP_ENABLED=true`, an explicit `https` `SITE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

   With billing on, connecting and using an assistant needs the same working plan as the workspace.

   On Workers, the five `MCP_RL_*` rate-limit bindings in `wrangler.jsonc` set the per-minute limits; on Node, put a proxy rate limit in front of `/mcp`.

### Billing with Stripe (optional)

Billing is off until `STRIPE_SECRET_KEY` is set, so a self-hosted copy has no paywall: access stays with `PILOT_EMAILS` and `ADMIN_EMAILS`. With it on, those lists still get in for free, and everyone else is sent to `/billing` to subscribe through Stripe Checkout and manages their plan, card, invoices and cancellation in the Stripe Customer Portal. Prices, trial length and tax handling all come from the environment (see the Billing section of `.env.example`); nothing is hardcoded.

1. In Stripe, create a product with a recurring monthly and/or yearly price and put the price ids in `STRIPE_PRICE_MONTHLY` / `STRIPE_PRICE_YEARLY`.
2. Add a webhook endpoint for `<SITE_URL>/api/billing/webhook` with these events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
3. Set `SUPABASE_SERVICE_ROLE_KEY`: checkout saves each user's Stripe customer with it and the webhook writes subscriptions with it; users can only read their own subscription.
4. Turn on the Customer Portal (Settings → Billing → Customer portal) with payment method updates, invoice history, cancellation and, if you offer both, switching between the monthly and yearly prices.
5. For EU VAT, set up Stripe Tax and set `STRIPE_AUTOMATIC_TAX=true`; `STRIPE_TAX_ID_COLLECTION=true` lets businesses enter a VAT number. Checkout asks customers to consent to immediate access and acknowledge losing the EU right of withdrawal unless `STRIPE_WITHDRAWAL_CONSENT=false`; this needs a Terms of Service URL in Stripe's public details, and with `SITE_URL` set the checkbox text links to `/tos`.

Subscriptions that are active, trialing or `past_due` (the grace period while Stripe retries a failed card) open the workspace; `past_due` users see a banner linking straight to the payment form. Unpaid, canceled or incomplete subscriptions are sent to `/billing`, which is outside `/dashboard` so they never receive the catalog. The check runs on the server, in the middleware and in `/api/media`. Locally, forward events with `stripe listen --forward-to localhost:3000/api/billing/webhook` and use test-mode keys.

### Deploy on Cloudflare Workers

The app runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare). `wrangler.jsonc` lists what it needs: an R2 bucket for the page cache, a D1 database for cache tags, and a Durable Object queue. Create the bucket and database in your own account and put their names and the database id in `wrangler.jsonc`.

```sh
pnpm cf:preview   # build and run the Workers version locally
```

Build in CI, not on your machine: the build includes any local `.env` files in the Worker. With [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), connect the repository and use:

- Build command: `pnpm run cf:build`
- Deploy command: `pnpm exec opennextjs-cloudflare deploy`
- Build variables: `NODE_VERSION=24`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and, if used, `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED`. Also set `CATALOG_PROVIDER`, `CATALOG_API_URL` and `CATALOG_API_KEY` here: the workspace pages are rendered at build time from the catalog, then refreshed every 60 seconds. Without them the build renders the demo catalog.
- Runtime variables and secrets: the rest of `.env.example`, set on the Worker. The `CATALOG_*` values must match the build ones.

## 🛠️ Tech stack

- **Next.js 15** (App Router) and **React 19**, in strict **TypeScript**
- **Tailwind CSS** for styling
- **Supabase** for sign-in and Postgres, with row-level security
- **node:test** and **c8** for tests and coverage

## ✅ Checks

CI runs typecheck, lint and tests with coverage on every pull request and on `main`.

```sh
pnpm typecheck
pnpm lint
pnpm test           # or pnpm test:coverage
pnpm build
```

## 🎬 Content and takedowns

Every item in Feectory's hosted catalog keeps a link to the original post and names the advertiser. Video plays only for signed-in users; shared collections show a thumbnail and a link to the original instead. If you own content in the catalog and want it removed, contact us through the details in the [Terms](https://feectory.com/tos). A removed item leaves the app within a minute, and media links already handed out for it stop working right away.

## 🤝 Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and report security problems privately as described in [SECURITY.md](SECURITY.md).

## 📄 Licence

[GNU Affero General Public License v3.0](LICENSE). If you run a modified version of Feectory as a service, the AGPL requires you to make your changes available to its users under the same licence. "Feectory" and the Feectory logo are trademarks of the Feectory team and aren't covered by the code licence.
