# Validation and remaining live checks

## Automated checks

`npm test` builds the shared package and runs Node's test runner through Supertest. Tests use the real Express application, real shared validation and real Mongoose schema validation, with isolated database/provider doubles where a live service would be needed.

Covered behavior includes Google state/nonce/PKCE, first-login account creation, blocked accounts, replay rejection, HttpOnly sessions, anonymous and forged-identity rejection, per-user planner persistence, stale revisions, mutation-origin checks, legacy imports, private uploads/downloads, retry idempotency, concurrent cleanup, owner isolation, trash/restore, metadata edits, oversize and invalid files, and logout revocation. The Cloudinary adapter test verifies authenticated raw upload options, signed server-side download parameters and bytes without calling a real account.

`npm run typecheck` checks all workspaces. `npm run build` builds the real Next.js frontend and compiled Express API.

## Local component interactions

`npm run test:ui` uses React Testing Library and JSDOM with a deterministic API double. It checks six flows: automatic 240-minute allocation and block completion, topic readiness after remount, a separate future-semester subject with topics/date, a past-paper upload carrying semester/year/title metadata, successful server saves with browser storage disabled, and retry feedback after a sign-out network failure. It does not simulate real Google or Cloudinary account configuration.

Validation on November 2, 2026: all 15 API tests and all six component flows passed, along with TypeScript and the production Next.js/Express build. In the production Next.js preview, browser checks passed for anonymous redirection to login, the local fake-provider sign-in transition, automatic four-hour planning, block completion, saved state after reload, and sign-out. These checks exercise the actual Next.js proxy and Express sessions with isolated storage and identity doubles. They do not establish real-provider connectivity or a complete browser end-to-end pass. Mobile CSS is retained from the existing responsive planner; this continuation did not repeat a mobile viewport check.

The setup CLI also accepted valid fixture configuration and rejected an invalid email allowlist and out-of-range port without printing secret values. It now uses the same configuration schema as API startup.

## Real MongoDB integration

Run against a **dedicated test MongoDB server**, with an account allowed to create/drop a temporary database:

```sh
MONGODB_TEST_URI=mongodb://127.0.0.1:27017 npm run test:integration
```

The test generates a unique `study_sprint_test_...` database and drops only that database on cleanup. It exercises actual Mongoose records/indexes, Mongo-backed sessions, account isolation, concurrent revision updates and paper metadata. Google and Cloudinary remain deterministic adapters for this database test.

If `MONGODB_TEST_URI` is absent, `mongodb-memory-server` attempts to download and start a temporary local MongoDB binary. Some managed environments do not permit that process. The temporary MongoDB binary exited during startup in this managed environment (exit code 100 in the November 2 check; the earlier attempt reported `Operation not permitted`), so live MongoDB integration was **not verified here**. The contract tests do not substitute for that final check.

## Isolated browser fixture

`npm run preview:test` is a development-only UI fixture: fake Google accounts, temporary in-memory records and temporary file storage. Its API refuses to start unless the test launcher sets `NODE_ENV=test`. It is separate from `apps/api/src/index.ts` and is never part of `npm start`.

The fixture's Continue with Google button signs in a fake account for browser interaction testing. It does not verify real Google credentials or persist across restarts. Never deploy this fixture or describe it as real authentication.

## Live-provider acceptance

After filling your own settings, run the normal app with `npm run dev`. Complete a real Google login, restart the API and verify the session survives; save/reload a plan; upload a PDF and image to your own Cloudinary environment; verify downloaded bytes; trash/restore; and check a second account cannot read the owner's paper route. Check provider billing/quotas and production Secure-cookie behavior on the chosen host.

Google consent configuration, MongoDB connectivity, actual Cloudinary uploads/downloads and production hosting need the account owner's configuration. No live credentials were supplied or used during the conversion.
