# Project Proposal: Study Sprint (TU BCA Exam Planner & Past-Paper Archive)

## 1. Introduction

Preparing for university board examinations—such as Tribhuvan University's Bachelor of Computer Applications (TU BCA)—requires juggling multiple subjects, tracking unit-by-unit syllabus readiness, managing daily study hours against fixed exam routines, and organizing past board question papers across semesters. Conventional note-taking apps, spreadsheets, and scattered file folders lack exam-aware scheduling, syllabus coverage tracking, and integrated revision-safe synchronization across devices.

**Study Sprint** is a full-stack web application designed to serve as an integrated exam preparation workspace for TU BCA students across semesters 1–8. Built on a modern Next.js + Express + Node.js + MongoDB (Next-MERN) monorepo architecture, Study Sprint combines an automated daily study-block planner, syllabus and topic readiness tracking, Bikram Sambat (BS) and Gregorian (AD) exam routine management, practice-score analytics, a private cloud-backed past-paper archive, and an optional AI study copilot. Security and privacy are enforced end-to-end using Google OAuth 2.0 / OpenID Connect with PKCE, server-side email allowlisting, MongoDB-backed HttpOnly sessions, and authenticated private file storage via Cloudinary.

---

## 2. Objective of the Project

The primary objectives of **Study Sprint** are:

1. **Structured Multi-Semester Exam Planning:** Enable students to manage independent exam sessions for TU BCA semesters 1–8, supporting both preloaded TU BCA curriculum subjects (2018 and 2025 curriculum variants) and custom user-defined subjects, topics, and exam dates.
2. **Automated & Adaptive Daily Study Scheduling:** Provide a daily planner (defaulting to a 4-hour / 240-minute daily budget) that prioritizes subjects by exam proximity, readiness, and user-defined priority, generating actionable study blocks (`Learn`, `Practise`, `Recall`, `Past paper`).
3. **Syllabus Coverage & Practice Readiness Tracking:** Track unit-level and topic-level completion, highlight high-yield topics, and record practice/mock test scores against target benchmarks (e.g., 40–45/60).
4. **Private Board Question-Paper Archive:** Offer a secure, searchable repository for PDF, JPEG, PNG, and WebP past papers with metadata tagging (semester, title, subject name, course code, exam year, and paper type), inline preview, download, and reversible trash/restore functionality.
5. **Visual Study Analytics:** Present study time distribution, planned-versus-completed progress, streaks, and subject readiness metrics using interactive charts.
6. **AI-Assisted Study Copilot (Optional Integration):** Support configurable AI assistance (via Groq or local Ollama) for streaming study Q&A, smart daily block suggestions, routine extraction, and vision/text-based past-paper analysis.
7. **Reliable & Secure Multi-Device Persistence:** Protect concurrent edits with optimistic concurrency control (revision checks returning HTTP `409` on conflicts), JSON backup export/import, and strict per-user data isolation.

---

## 3. Scope of the Project

### In Scope
- **User Authentication & Access Control:**
  - Google OAuth 2.0 / OpenID Connect authorization-code flow with state, nonce, and PKCE (`S256`).
  - Server-side approved email allowlist and immutable Google subject (`sub`) binding.
  - Persistent server-side sessions stored in MongoDB (`connect-mongo`) with signed HttpOnly cookies and origin checks on state-changing requests.
- **Planner & Curriculum Management (`apps/web`, `packages/shared`):**
  - Six core workspace views: **Today** (daily block schedule), **Syllabus** (units, topics, high-yield flags, practice scores), **Routine** (AD and BS exam dates and exam times), **Semesters** (multi-session management for semesters 1–8), **Papers** (past-paper archive), and **Analytics** (study progress charts).
  - Real-time client-side state updates synchronized to MongoDB with revision-based optimistic concurrency and JSON workspace backup export/import (including v1-to-v2 schema upgrade support).
- **Past-Paper Management (`apps/api`, Cloudinary):**
  - Multipart uploads for PDF, JPEG, PNG, and WebP files (up to 20 MiB per file, up to 10 files per sequential batch) with extension-to-magic-byte signature validation and upload idempotency keys (`uploadId`).
  - Filtered, paginated search (by semester, query string, and trash state), metadata editing, reversible soft-delete/restore, and authenticated server-proxied file streaming.
- **AI Copilot (`apps/api/src/ai.ts`, `apps/web/app/ai-copilot.jsx`):**
  - Configurable backend (`groq`, `ollama`, or `disabled`) supporting streaming chat, structured study-plan generation, and past-paper analysis.

### Out of Scope / Deliberate Boundaries
- **Automated Grading & Exam Prediction:** The system does not automatically grade written answers, guarantee exam scores, or predict official exam questions.
- **Full Document OCR Engine:** Past-paper search operates on user-entered metadata (and AI text/vision inspection when explicitly triggered), rather than maintaining a full-text OCR search index over all uploaded PDFs/images.
- **Public Multi-Tenant SaaS Billing/Admin Portal:** Designed as a private/personal or small-cohort application controlled by a server-side email allowlist without self-service password registration or billing subsystems.

---

## 4. Methodology

The project follows an **iterative, modular monorepo software development methodology** organized across three workspaces (`apps/web`, `apps/api`, and `packages/shared`):

1. **Requirement Analysis & Domain Modeling:**
   - Mapped TU BCA semester structures, curriculum versions (2018 and 2025), and exam routine workflows (supporting both Nepalese Bikram Sambat display and ISO Gregorian storage).
   - Designed shared TypeScript domain types and Zod validation schemas (`packages/shared`) as the single source of truth for both client and server.
2. **Modular Architecture & API-First Design:**
   - Separated the Next.js App Router frontend from a standalone Express 5 REST API server, using a same-origin `/api/*` rewrite proxy so session cookies remain first-party and provider secrets never reach the browser.
   - Modeled MongoDB collections (`users`, `planners`, `papers`, `auth_sessions`) via Mongoose with compound indexes for paginated queries and unique indexes for user ownership.
3. **Security-by-Design Implementation:**
   - Applied Helmet security headers, Content Security Policy (`frame-ancestors 'none'`), rate limiting on login, upload, and AI routes, `Origin` verification on mutations, and server-side Cloudinary signed URL fetching so storage credentials stay private.
4. **Iterative Testing & Verification:**
   - **Unit & API Contract Tests:** Node's built-in test runner (`node --test`) + Supertest covering OAuth flows, session security, optimistic concurrency (`409` conflicts), owner isolation, and file validation using isolated doubles.
   - **UI Component Tests:** React Testing Library + JSDOM (`npm run test:ui`) validating automatic 240-minute scheduling, topic readiness, semester isolation, paper upload metadata, and resilient error recovery.
   - **Integration & Preview Checks:** Mongoose + MongoDB integration suite (`test:integration`) and an isolated local browser-QA fixture (`preview:test`).

---

## 5. Technology Stack

| Layer / Domain | Technologies & Libraries | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js `16.4.5` (App Router), React `19.2.6`, JavaScript (JSX) | Responsive UI, SSR shell, same-origin `/api/*` proxy |
| **UI Icons & Charts** | `lucide-react` `1.31.0`, `recharts` `^3.11.0` | Interface iconography and interactive study analytics bar charts |
| **Backend Runtime & API** | Node.js `>=22.13.0`, Express `5.3.0`, TypeScript | Standalone REST API server, auth callbacks, file streaming, AI endpoints |
| **Database & ODM** | MongoDB, Mongoose `9.11.4`, `connect-mongo` `6.0.0` | Persistent user, planner, paper metadata, and session storage |
| **Authentication** | `google-auth-library` `11.3.2`, `express-session` `1.19.0` | Google OAuth/OIDC verification with PKCE and HttpOnly cookie sessions |
| **File Storage & Upload** | Cloudinary `2.11.0`, `multer` `2.5.0` | Private raw/authenticated storage for past-paper PDFs and images |
| **Validation & Security** | `zod` `4.6.7`, `helmet` `8.3.0`, `express-rate-limit` `8.7.2` | Shared schema validation, HTTP security headers, rate limiting |
| **AI Integration (Optional)** | Groq API / Local Ollama (OpenAI-compatible REST + streaming) | Study Copilot chat, plan suggestions, and past-paper analysis |
| **Testing & Tooling** | Node Test Runner, Supertest `7.3.1`, React Testing Library `16.3.3`, JSDOM `30.1.3`, `mongodb-memory-server` `11.3.0`, `tsx`, Prettier, Docker Compose | Unit/API contract tests, DOM flow tests, integration tests, local MongoDB orchestration |

---

## 6. Expected Output

Upon completion and deployment, the project delivers the following concrete outputs:

1. **Interactive Web Application (`@studysprint/web`):**
   - A Google-authenticated, mobile- and desktop-responsive TU BCA exam planner featuring daily 4-hour block scheduling, unit/topic readiness meters, dual AD/BS exam routine tables, multi-semester session switching, and interactive Recharts analytics.
2. **Secure REST API & Database Backend (`@studysprint/api`):**
   - A hardened Express + MongoDB service exposing authenticated endpoints for user sessions (`/api/auth/*`), revision-checked workspace persistence (`/api/planner`), private past-paper CRUD and streaming (`/api/papers/*`), and AI Copilot operations (`/api/ai/*`).
3. **Shared Domain & Validation Package (`@studysprint/shared`):**
   - Reusable TypeScript modules (`planner.ts`, `papers.ts`, `validation.ts`) ensuring consistent scheduling algorithms, curriculum definitions, and payload/file validation across frontend and backend.
4. **Private Cloud Past-Paper Archive:**
   - A working document bank supporting validated PDF and image uploads to Cloudinary, metadata search, in-browser preview/download, and reversible trash management.
5. **Automated Test Suite & Project Documentation:**
   - Passing TypeScript checks, API contract tests, UI interaction tests, production build scripts, and comprehensive markdown documentation (`README.md`, `docs/SETUP.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/TESTING.md`, `docs/DEPLOYMENT.md`).

---

## 7. Conclusion

**Study Sprint** addresses the practical challenges faced by TU BCA students during high-pressure exam preparation by unifying daily time-blocking, syllabus tracking, exam routine awareness, visual analytics, AI-assisted planning, and private past-paper archiving into a single cohesive platform. By adopting a cleanly separated Next.js, Express, Node.js, and MongoDB monorepo backed by shared Zod validation, optimistic concurrency control, Google OIDC authentication, and private Cloudinary storage, the project demonstrates production-grade full-stack engineering practices while remaining maintainable, extensible across all eight semesters, and strictly protective of user privacy.
