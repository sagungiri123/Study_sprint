# Study Sprint · BCA exam planner

A private study planner and board-question archive for Sagun's TU BCA preparation. This standalone edition uses **Next.js + Express + Node.js + MongoDB**, with **Google OAuth/OpenID Connect** for sign-in and **Cloudinary** for private file storage. Next.js uses React internally; it replaces the separate React SPA in the usual MERN stack.

## What it does

- Keep separate exam sessions for all semesters 1–8, add subjects or load TU BCA curriculum subjects, edit syllabus topics and exam dates, and choose active subjects.
- Plan a four-hour day, adjust subject priorities, track topic readiness, complete study blocks, and record practice scores toward 40–45/60.
- Start with the supplied fourth-semester routine: OS Mangsir 10, Numerical Methods 14, Software Engineering 16, Scripting Language 21, DBMS 23, 2083 BS. Stored Gregorian dates run from November 26 to December 9, 2026; all dates remain editable. Future-semester subjects are user-entered drafts.
- Upload PDF, JPEG, PNG or WebP past papers for semesters 1–8, up to 20 MiB each and 10 files per batch. Search by paper metadata, preview/download, edit labels, move to trash and restore.
- Save plans in MongoDB and paper bytes in Cloudinary. Each signed-in account sees only its own records. Concurrent plan changes are protected by a revision check.
- Export/import JSON study-plan backups. Paper binaries are separate from JSON backups.

## Run locally

Requirements: Node.js **22.13+**, npm, MongoDB (local or Atlas), a Google OAuth web client, and a Cloudinary account.

```sh
npm ci
npm run setup
```

Edit `apps/api/.env` with your own provider settings and approved Google email. The setup command generates a random session secret. It never overwrites existing configuration. `apps/web/.env.local` contains only the internal Express URL.

For local MongoDB, if Docker is available:

```sh
docker compose up -d mongo
```

Then:

```sh
npm run setup:check
npm run dev
```

Open **http://localhost:3000** and select **Continue with Google**. The first successful login creates the account; later logins use the same Google subject ID. There is no separate password registration form.

## Commands

| Command                    | Purpose                                                                          |
| -------------------------- | -------------------------------------------------------------------------------- |
| `npm run setup`            | Create local environment files and a random session secret                       |
| `npm run setup:check`      | Validate settings without printing secret values                                 |
| `npm run dev`              | Run shared TypeScript watch, Express and Next.js                                 |
| `npm run typecheck`        | Check all three workspaces                                                       |
| `npm test`                 | Run API contract, authorization and provider-adapter tests with isolated doubles |
| `npm run test:ui`          | Exercise six planner and reliability flows in an isolated local DOM              |
| `npm run test:integration` | Exercise real MongoDB models and session storage; see testing guide              |
| `npm run build`            | Build shared package, Express and production Next.js                             |
| `npm start`                | Start built API and frontend                                                     |
| `npm run format`           | Format source and documentation                                                  |

## Project layout

```text
apps/web/        Next.js App Router UI and same-origin API proxy
apps/api/        Express API, Google authentication, Mongoose models, Cloudinary adapter
packages/shared/ Planner logic, types, validation and file validation shared by both apps
scripts/         Setup, validation and development/production launch commands
docs/            Provider setup, architecture, API, deployment, migration and testing
```

Read [provider setup](docs/SETUP.md), [architecture and database](docs/ARCHITECTURE.md), [API reference](docs/API.md), [deployment](docs/DEPLOYMENT.md), [migration](docs/MIGRATION.md), and [testing](docs/TESTING.md).

Recent reliability fixes also keep successful saves working when browser storage is disabled, show a retry message when sign-out loses its connection, and keep temporary API failures on a recovery screen. The setup check now uses the API’s exact configuration schema. See [validation notes](docs/TESTING.md) for checked behavior and remaining live-provider checks.

## Privacy and hosting status

This is a separate, runnable Node project. It has not been deployed to a new public host. The existing ChatGPT-hosted planner still runs its previous Workers/D1/R2 implementation. That hosting environment does not run this conventional Express/Mongoose stack.

The new application requires Google sign-in plus an explicit server-side email allowlist. Keep that list limited to yourself for personal use. Provider keys belong only in the API environment or your host's secret manager. Do not put them in `NEXT_PUBLIC_*`, commit `.env`, or send them in chat.

Use a private repository and restricted hosting until you choose to share the project. The included browser-QA fixture is deliberately separate from production: it uses fake accounts and temporary memory storage, and must never be used as a deployment command.
