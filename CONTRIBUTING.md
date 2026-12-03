# Contributing to Feectory

Thanks for helping. This guide covers how to get the app running and what we look for in a pull request.

## Get it running

Follow **Run locally** in the [README](README.md). You need Node 24 (`nvm use`), pnpm and a Supabase project. The library runs on fictional demo data, so you don't need access to Feectory's curated catalog.

## Before you open a pull request

- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Keep pull requests focused on one change.
- Run the checks; CI runs the same ones:

  ```sh
  pnpm typecheck
  pnpm lint
  pnpm test
  pnpm build
  ```

- Add or update tests for logic you change. See [tests/README.md](tests/README.md) for where they go and how to write them.
- Database changes go in a new file in `supabase/migrations/`, with row-level security on every new table.
- Never commit secrets, real user data or real catalog content.

## Licence

Feectory is licensed under the [GNU Affero General Public License v3.0](LICENSE). By submitting a contribution, you agree that it's licensed under the same terms.

## Security

Please report security problems privately, as described in [SECURITY.md](SECURITY.md).
