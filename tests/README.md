# Tests

Unit tests run on Node's built-in test runner (`node:test` + `node:assert/strict`) through `tsx`, so they are plain TypeScript with no extra framework. Coverage comes from [c8](https://github.com/bcoe/c8), which reads V8's own coverage data and maps it back to the `.ts` sources.

```bash
pnpm test            # run every tests/**/*.test.ts
pnpm test:watch      # re-run on change
pnpm test:coverage   # run and write coverage/ (open coverage/index.html)
```

CI (`.github/workflows/checks.yml`) runs typecheck, lint and `test:coverage` on every pull request and uploads the HTML report as an artifact.

## Where tests go

Tests mirror the path of the code they cover, under `tests/`:

| Source                         | Test                                     |
| ------------------------------ | ---------------------------------------- |
| `libs/pilot-access.ts`         | `tests/libs/pilot-access.test.ts`        |
| `libs/dashboard/routes.ts`     | `tests/libs/dashboard/routes.test.ts`    |
| `app/api/lead/route.ts`        | `tests/app/api/lead/route.test.ts`       |

Import the code under test with the `@/` alias (`import { hasPilotAccess } from "@/libs/pilot-access"`), so a test doesn't break if it moves. Shared fakes and fixture builders go in `tests/helpers/` once two or more test files need the same one.

## How to write them

- **Keep tests offline.** Functions that call the network or Supabase take that dependency as a parameter, so the test can pass a fake `fetch` or Supabase client. Never hit real services.
- **Keep logic out of route handlers and components.** Route files and React components should be thin wrappers around functions in `libs/`. Those functions are what we test; the wrappers are covered by `pnpm build` and by using the app.
- **Name tests by behaviour**, e.g. `test("keeps out anyone not on either list", …)`.

## Coverage

`.c8rc.json` measures `app/`, `components/`, `libs/`, `config.ts` and `middleware.ts`, including files no test loads (they show as 0%), so the report is a map of what is still untested. There is no minimum yet. Once the main `libs/` modules are covered, add a floor so coverage can't drop:

```json
"check-coverage": true,
"lines": 60,
"branches": 60,
"functions": 60
```

Good next targets: `libs/dashboard/routes.ts` and the workspace state logic in `components/dashboard/WorkspaceProvider.tsx` (once it is split into testable functions).

## React component tests (later)

Component tests need a DOM. The usual stack is Vitest + jsdom + Testing Library, and the project's Node 24 runs current versions of them (jsdom 31 asks for Node 24.15 or newer, so keep Node 24 up to date). To add them:

1. `pnpm add -D vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/dom @testing-library/user-event`
2. Add a `vitest.config.ts` with the `@` alias and `environment: "jsdom"`.
3. Move these tests over by swapping `import test from "node:test"` for `import { test } from "vitest"` (`node:assert` keeps working), and replace c8 with `@vitest/coverage-v8`.
