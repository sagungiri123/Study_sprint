# Study Sprint · TU BCA Exam Planner

A private study planner, analytics dashboard, and past-paper archive for TU BCA exam preparation across semesters 1–8. Built as an npm-workspaces monorepo using **Next.js (React) + Express + Node.js + MongoDB**, with **Google OAuth/OpenID Connect** for sign-in, **Cloudinary** for private file storage, **Recharts** for progress visualization, and an optional **AI Copilot** powered by **Groq** or local **Ollama**.

## Features

- **Six workspace views + Settings:** **My study day**, **Syllabus tracker**, **Exam routine**, **Progress & Analytics**, **Semesters**, and **Past papers**, plus a slide-over **AI Copilot** (`Ctrl+/` or `Cmd+/`).
- **Multi-semester planning (1–8):** Manage separate exam sessions per semester, load either the **TU BCA New 2025 (`BCA ###`)** or **Legacy 2018 (`CACS###` / `CA*###`)** curriculum subjects, or add custom subjects, syllabus units/topics, and editable exam dates.
- **Automated daily study planner:** Plan a default 4-hour (240-minute) day, adjust subject priorities, track topic readiness (`Unread`, `Revising`, `Ready`), complete study blocks (`Learn`, `Practise`, `Recall`, `Past paper`), and record mock scores against customizable per-subject targets (default `45/60`).
- **Preloaded routine with BS & AD dates:** Starts with the supplied 4th-semester routine (OS Mangsir 10, Numerical Methods 14, Software Engineering 16, Scripting Language 21, DBMS 23, 2083 BS; stored Gregorian dates from November 26 to December 9, 2026). All dates remain editable.
- **Progress & Analytics:** Interactive Recharts views for daily planned vs. completed hours, adherence, study streaks, and subject/unit readiness across 7-day, 14-day, and weekly ranges.
- **Private past-paper & syllabus archive:** Upload PDF, JPEG, PNG, or WebP files (up to 20 MiB each, 10 files per batch) for semesters 1–8 with paper types `Regular`, `Partial`, `Other`, and `Syllabus`. Supports magic-byte/extension verification, metadata search, inline preview/download, label editing, reversible trash/restore, and PDF text extraction via `pdfjs-dist` on upload.
- **Optional AI Copilot:** Supports streaming SSE chat grounded in planner state and uploaded papers (with automatic paper hydration), multimodal/text past-paper analysis, syllabus extraction into units/topics, and daily study-plan suggestions via **Groq** or **Ollama** (or `disabled`).
- **Safe persistence & backups:** Stores plans and paper metadata in MongoDB, sessions in `auth_sessions` (`connect-mongo`), and original file bytes in Cloudinary as authenticated raw assets. Concurrent workspace edits are protected by revision checks (`409` on conflict), and study plans support JSON backup export/import (including v1-to-v2 upgrade).

## Tech stack

| Layer          | Technologies                                                                 |
| -------------- | ---------------------------------------------------------------------------- |
| Frontend       | Next.js 16 (App Router), React 19, Recharts 3, Lucide React                  |
| Backend API    | Node.js `>=22.13`, Express 5, TypeScript 5, Zod 4, Helmet, Multer            |
| Database       | MongoDB 8, Mongoose 9, `connect-mongo` (`express-session`)                   |
| Auth & Storage | Google OAuth 2.0 / OIDC with PKCE (`google-auth-library`), Cloudinary (raw)  |
| Documents & AI | `pdfjs-dist`, Groq Cloud or local Ollama (OpenAI-compatible chat/vision API) |
| Testing        | Node test runner, Supertest, React Testing Library, JSDOM, MongoDB Memory    |

## Project structure

```text
Study-Sprint-Next-MERN/
├── apps/
│   ├── api/                         # Express 5 REST API (@studysprint/api)
│   │   ├── src/
│   │   │   ├── index.ts             # Server entry, env loading, MongoDB & graceful shutdown
│   │   │   ├── app.ts               # Express routes, auth/origin/rate-limit/error middleware
│   │   │   ├── config.ts            # Zod environment configuration schema
│   │   │   ├── database.ts          # Reusable Mongoose connection helpers
│   │   │   ├── models.ts            # Mongoose models: User, Planner, Paper
│   │   │   ├── google.ts            # Google OAuth/OIDC authorization-code + PKCE adapter
│   │   │   ├── cloudinary.ts        # Authenticated raw upload & signed server-side download
│   │   │   ├── ai.ts                # Groq/Ollama provider adapter & pdfjs-dist extraction
│   │   │   ├── errors.ts            # HttpError and Mongo duplicate-key helper
│   │   │   └── types.ts             # API, storage, auth, AI, and session typings
│   │   ├── tests/
│   │   │   ├── unit.test.ts         # API, auth, storage, validation & AI tests (isolated doubles)
│   │   │   ├── integration.test.ts  # Real MongoDB model, index & session integration test
│   │   │   ├── fixtures.ts          # Shared test fixtures and doubles
│   │   │   └── preview.ts           # Dev-only fake-provider API for preview:test (NODE_ENV=test)
│   │   ├── .env.example             # API environment template (copied to .env by setup)
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/                         # Next.js 16 App Router UI (@studysprint/web)
│       ├── app/
│       │   ├── layout.jsx           # Root layout, metadata, favicon, global CSS
│       │   ├── globals.css          # Design tokens, layouts, and responsive styles
│       │   ├── page.jsx             # Server-side session check & recovery screen
│       │   ├── login/page.jsx       # Split frosted-glass Google sign-in page
│       │   ├── planner.jsx          # Main workspace shell (6 views + settings dialog)
│       │   ├── past-papers.jsx      # Past-paper & syllabus archive UI
│       │   ├── analytics.jsx        # Progress & Analytics view
│       │   ├── dashboard-charts.jsx # Recharts study-hours & readiness visualizations
│       │   ├── ai-copilot.jsx       # Slide-over AI Copilot drawer (Ctrl+/ or Cmd+/)
│       │   └── dialog.jsx           # Reusable modal dialog component
│       ├── lib/
│       │   ├── papers.js            # Re-export of @studysprint/shared/papers
│       │   ├── planner.js           # Re-export of @studysprint/shared/planner
│       │   └── validation.js        # Re-export of @studysprint/shared/validation
│       ├── public/
│       │   ├── favicon.svg
│       │   └── login-bg.jpg
│       ├── tests/
│       │   └── planner.test.jsx     # React Testing Library UI interaction tests
│       ├── .env.example             # Web proxy template (copied to .env.local by setup)
│       ├── next.config.mjs          # Same-origin /api/* rewrites, body limit & security headers
│       ├── jsconfig.json
│       ├── AGENTS.md                # Generated Next.js agent instructions
│       ├── CLAUDE.md                # Points to AGENTS.md
│       └── package.json
├── packages/
│   └── shared/                      # Shared domain logic & schemas (@studysprint/shared)
│       ├── src/
│       │   ├── planner.ts           # Routines, 2018 & 2025 curricula, BS/AD & scheduling logic
│       │   ├── validation.ts        # Zod workspace/save schemas and v1-to-v2 migration
│       │   └── papers.ts            # Paper metadata schema, magic-byte inspection & helpers
│       ├── package.json
│       └── tsconfig.json
├── scripts/
│   ├── setup.mjs                    # Creates local env files and generates SESSION_SECRET
│   ├── check-setup.mjs              # Validates API env against apps/api/src/config.ts
│   ├── dev.mjs                      # Frees ports 3000/4000 and runs shared watch, API & web
│   ├── start.mjs                    # Starts compiled Express API and production Next.js server
│   ├── test-ui.mjs                  # Runs apps/web/tests/planner.test.jsx via Node test runner
│   ├── preview-test.mjs             # Launches isolated fake-provider browser QA fixture
│   └── processes.mjs                # Shared child-process lifecycle & port helpers
├── docs/
│   ├── SETUP.md                     # MongoDB, Google OAuth, Cloudinary & session setup
│   ├── ARCHITECTURE.md              # Request flow, MongoDB collections, auth & paper archive
│   ├── API.md                       # Core REST API contract & error codes
│   ├── DEPLOYMENT.md                # Private Node hosting & reverse-proxy checklist
│   ├── MIGRATION.md                 # Importing backups from the earlier hosted edition
│   ├── TESTING.md                   # Automated, integration, UI & live-provider checks
│   ├── CHANGES.md                   # November 2, 2026 reliability fixes & delivery notes
│   └── ai-agent-implementation-plan.md # AI Copilot architecture & roadmap
├── compose.yaml                     # Optional local MongoDB 8.0 service (loopback port 27017)
├── package.json                     # Monorepo workspaces & root scripts
├── porposal.md                      # Academic project proposal document
├── .npmrc
└── README.md
```

## Run locally

Requirements: **Node.js 22.13+**, **npm**, **MongoDB** (local or Atlas), a **Google OAuth web client**, and a **Cloudinary** account. An AI provider key (**Groq** or local **Ollama**) is optional and only needed for the AI Copilot.

```sh
npm ci
npm run setup
```

`npm run setup` copies `apps/api/.env.example` → `apps/api/.env` and `apps/web/.env.example` → `apps/web/.env.local`, generating a random `SESSION_SECRET`. It never overwrites existing files.

Edit `apps/api/.env` with your MongoDB, Google OAuth, Cloudinary, and optional AI settings. For personal use, set `ALLOWED_GOOGLE_EMAILS` to your own email address(es) rather than leaving `*`.

For local MongoDB with Docker:

```sh
docker compose up -d mongo
```

Then validate your configuration and start all services:

```sh
npm run setup:check
npm run dev
```

Open **http://localhost:3000** and select **Continue with Google**. The first approved login creates the account; subsequent logins match the immutable Google subject ID. There is no separate password registration form.

## Environment variables

### `apps/api/.env`

| Variable                                                  | Purpose                                                                                             |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `NODE_ENV`, `PORT`                                        | Runtime mode (`development`/`production`/`test`) and Express listen port (default `4000`)           |
| `WEB_ORIGIN`                                              | Exact browser origin (must be `https://` in production)                                             |
| `MONGODB_URI`, `MONGODB_DB`                               | MongoDB connection string (`mongodb://` or `mongodb+srv://`) and database name                    |
| `SESSION_SECRET`                                          | Random secret (`>=32` chars) generated by `npm run setup`                                           |
| `TRUST_PROXY_HOPS`                                        | Trusted reverse-proxy hop count (`0` locally; set to actual hop count behind HTTPS proxy)           |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                | Google OAuth Web application client credentials                                                     |
| `GOOGLE_REDIRECT_URI`                                     | Must match `WEB_ORIGIN/api/auth/google/callback`                                                    |
| `ALLOWED_GOOGLE_EMAILS`                                   | Comma-separated allowed emails, or `*` to allow any verified Google account (`.env.example` uses `*`) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary credentials for private authenticated raw paper storage                       |
| `AI_PROVIDER`                                             | `groq` (default), `ollama`, or `disabled`                                                           |
| `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_VISION_MODEL`         | Groq credentials and text/vision model IDs (defaults: `qwen/qwen3.8-27b`)                           |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `OLLAMA_VISION_MODEL`  | Local Ollama OpenAI-compatible endpoint and text/vision model IDs                                   |

### `apps/web/.env.local`

| Variable           | Purpose                                                                               |
| ------------------ | ------------------------------------------------------------------------------------- |
| `API_PROXY_ORIGIN` | Internal Express API target for Next.js `/api/*` rewrites (default `http://127.0.0.1:4000`) |

Never place provider secrets in `apps/web/.env.local` or `NEXT_PUBLIC_*`.

## Commands

| Command                    | Purpose                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `npm run setup`            | Create local env files and a random `SESSION_SECRET`                                       |
| `npm run setup:check`      | Validate settings against `apps/api/src/config.ts` without printing secret values          |
| `npm run dev`              | Build shared package, free ports `3000`/`4000`, and run shared watch, Express, and Next.js |
| `npm run build:shared`     | Compile `@studysprint/shared`                                                              |
| `npm run build`            | Build shared package, Express API, and production Next.js frontend                         |
| `npm start`                | Start the compiled Express API and production Next.js server                               |
| `npm run typecheck`        | Build shared package and typecheck workspaces                                              |
| `npm test`                 | Run API contract, auth, storage, validation, and AI tests with isolated doubles            |
| `npm run test:ui`          | Run planner UI interaction tests in React Testing Library / JSDOM                          |
| `npm run test:integration` | Run real MongoDB model, index, and session tests (see [testing guide](docs/TESTING.md))    |
| `npm run check`            | Run `typecheck`, `test`, `test:ui`, and `build` in sequence                                |
| `npm run preview:test`     | Launch isolated dev-only browser QA fixture with fake auth and in-memory storage           |
| `npm run format`           | Format source, config, and docs with Prettier                                              |

## API overview

All browser requests go through the Next.js origin at `/api/*`, which proxies to Express. State-changing requests must match `WEB_ORIGIN`.

- **Health & Auth:** `GET /api/health`, `GET /api/auth/google`, `GET /api/auth/google/callback`, `GET /api/auth/me`, `POST /api/auth/logout`
- **Planner:** `GET /api/planner`, `PUT /api/planner`
- **Papers & Syllabus:** `GET /api/papers`, `POST /api/papers`, `PATCH /api/papers/:id`, `GET /api/papers/:id/file` (`?download=1`)
- **AI Copilot:** `GET /api/ai/status`, `POST /api/ai/chat` (SSE), `POST /api/ai/papers/:id/analyze`, `POST /api/ai/papers/:id/extract-syllabus`, `POST /api/ai/suggest-plan`

See [API reference](docs/API.md) for core request/response contracts and error codes (note that `/api/ai/*` routes are defined in [app.ts](apps/api/src/app.ts)).

## Documentation

- [Provider setup](docs/SETUP.md) — MongoDB, Google OAuth, Cloudinary, and sessions
- [Architecture and database](docs/ARCHITECTURE.md) — request flow, collections, auth, and paper storage
- [API reference](docs/API.md) — endpoints, schemas, and error handling
- [Deployment](docs/DEPLOYMENT.md) — private Node hosting and proxy-trust configuration
- [Migration](docs/MIGRATION.md) — importing JSON backups from the earlier hosted planner
- [Testing](docs/TESTING.md) — automated checks, real MongoDB integration, and live-provider checks
- [Changes](docs/CHANGES.md) — reliability fixes and delivery status
- [AI agent implementation plan](docs/ai-agent-implementation-plan.md) — AI Copilot design and roadmap
- [Project proposal](porposal.md) — academic scope, objectives, and methodology

## Privacy and hosting status

This is a standalone Node project and is separate from any previously hosted edition. No production host is configured automatically by this repository.

- `apps/api/.env.example` defaults `ALLOWED_GOOGLE_EMAILS` to `*` (any verified Google account). Restrict it to specific comma-separated email addresses when running a private personal instance.
- Keep MongoDB, Google, Cloudinary, session, and Groq secrets strictly in `apps/api/.env` or your host's secret manager—never commit `.env` files or expose them via `NEXT_PUBLIC_*`.
- `npm run preview:test` is a development-only browser-QA fixture using fake accounts and temporary in-memory storage; its API requires `NODE_ENV=test` and must never be used for deployment.
