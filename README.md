# Feectory

Feectory is a curated library of how consumer apps market themselves: real ads and organic posts from TikTok, Instagram, Meta and YouTube, organised by app and explained, so app marketers can study and reuse what works. Around the library, Feectory gives you tools to plan your own content.

This repository is the open-source Feectory app. The curated catalog behind [feectory.com](https://feectory.com) is maintained separately by the Feectory team. When you run this code yourself, the library shows **fictional demo data**, so everything works without access to it.

## What's in the app

The workspace lives at `/dashboard`:

- **Discover:** Library (ads and organic posts), Apps (browse and follow apps by category), Collections (save and share groups of examples).
- **Create:** Projects (a brief plus the examples you're using as references), Hooks and Slideshows.
- **Settings:** profile, connections and billing (several parts are still marked "coming soon").

Saves, collections, projects and followed apps are stored per user in Supabase, with row-level security limiting every row to its owner.

### Where the library content comes from

The apps, ads, posts, slideshows and hooks are the **catalog**. The app reads it only through a `CatalogProvider` (`libs/catalog/types.ts`), loaded once on the server by the dashboard layout. `CATALOG_PROVIDER` picks the source:

- `demo` (default): the fictional catalog in `libs/catalog/demo/`.
- `empty`: no content at all, useful for checking empty states.
- `api`: a Data API that serves the catalog over HTTP (`libs/catalog/api.ts`), set with `CATALOG_API_URL` and `CATALOG_API_KEY`. Feectory's hosted version uses its private Data API this way; any service that implements the same endpoints works.

Items can carry media: a hosted file (video, thumbnail, poster) or a platform embed. Hosted files always go through `/api/media/<item>/<variant>`, which checks access and redirects to a short-lived signed link from the provider. Video needs a signed-in user with pilot access; thumbnails and posters are public so shared collections can show them. Demo items have no media and show a coloured card.

## Run locally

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

   This creates the per-user workspace tables, the collection share-link function and the waitlist table.
2. In Supabase Auth, add your local and production `/api/auth/callback` URLs as allowed redirects and configure email delivery.
3. For sign-in links, set the **Magic Link** email template link to `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">Sign in</a>`. If new users sign up through email, use the same link in **Confirm Signup** with `type=signup`.
4. Google sign-in is optional: enable the Google provider in Supabase and set `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=true`.

## Checks

The codebase is strict TypeScript. CI runs typecheck, lint and tests with coverage on every pull request.

```sh
pnpm typecheck
pnpm lint
pnpm test           # or pnpm test:coverage
pnpm build
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please report security problems privately as described in [SECURITY.md](SECURITY.md).

## Licence

[GNU Affero General Public License v3.0](LICENSE). If you run a modified version of Feectory as a service, the AGPL requires you to make your changes available to its users under the same licence. "Feectory" and the Feectory logo are trademarks of the Feectory team and aren't covered by the code licence.
