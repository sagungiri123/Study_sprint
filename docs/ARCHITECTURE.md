# Architecture and database

## Request flow

The browser loads the Next.js App Router frontend. All browser API requests use the same origin at `/api/*`. Next.js rewrites those requests to the private Express service. Server-rendered account checks forward only the session cookie to that internal API.

Express verifies the MongoDB-backed session and current email allowlist before reading or changing user data. The API uses Mongoose for plans, users and paper metadata, Google for identity verification, and Cloudinary for original file bytes. The browser never receives a MongoDB URI, Google client secret or Cloudinary API secret.

## Workspace responsibilities

| Workspace         | Responsibility                                                                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| `apps/web`        | Laptop/mobile planner, topics, blocks, sessions, settings, backup import/export, past-paper UI        |
| `apps/api`        | Authentication, sessions, ownership, validation, revision updates, upload limits and private delivery |
| `packages/shared` | Typed subjects and routines, scoring/planning calculations, workspace schemas and file validation     |

Next.js is the React framework used by the frontend. Express remains a separate Node server rather than being replaced with Next API route handlers. This makes the requested MongoDB/Express/Next/Node architecture explicit for a college project.

## MongoDB collections

| Collection      | Main fields                                                                                                    | Indexes and relationship                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `users`         | `_id`, `googleSubject`, `email`, `name`, timestamps                                                            | Unique Google subject; email index. No password, access token or refresh token is stored. |
| `planners`      | `userId`, validated `state`, `revision`, `updatedAt`                                                           | Unique `userId`; one bounded workspace per user                                           |
| `papers`        | UUID `_id`, `userId`, semester, metadata, filename, MIME, size, Cloudinary asset IDs, `createdAt`, `trashedAt` | Compound owner/semester/trash/created/id index for filtered pagination                    |
| `auth_sessions` | Session ID, serialized session, expiry                                                                         | Managed by connect-mongo with expiry cleanup                                              |

The planner embeds its bounded exam sessions because the UI loads and saves the workspace as one document. Validation limits sessions, subjects and topic lengths, while Express caps JSON at 2 MiB. Paper records are separate documents because the archive grows independently and needs paginated queries. File bytes are stored outside MongoDB.

`state` is a Mongoose Mixed field with the shared Zod workspace validator. `revision` is an optimistic concurrency value: the client saves its last revision, and a conditional MongoDB update increments it. A conflicting edit returns HTTP 409 so another device cannot silently overwrite the newer workspace. The initial write uses the unique user index to handle competing creates.

## Google authentication

The authorization-code flow uses one-time state, a nonce, PKCE S256 and a five-minute flow lifetime. The official Google library exchanges the code and verifies the ID token's audience and signature; the adapter also checks nonce, verified email and subject. Express checks the email allowlist, creates/updates the user by immutable Google subject, regenerates the session ID and stores the user ID in the session.

The HttpOnly cookie contains only a signed opaque session identifier. Production uses Secure and SameSite=Lax. Logout destroys the server session and clears the cookie. Requests carrying the old ChatGPT hosting identity headers are never treated as Google login.

## Private paper archive

Every list, edit, trash, restore and download query includes the signed-in user ID. The API excludes provider identifiers from the public response. Trash hides a paper and blocks its file route without destroying its Cloudinary asset, so restoration is reversible.

Uploads have a UUID retry key and a unique temporary Cloudinary public ID per attempt. If two requests race, the unique paper ID chooses the winner; the loser removes only its own unused asset and returns the already-saved paper. File extension and content signature must agree. PDFs/images are at most 20 MiB. The API bounds memory by allowing two simultaneous uploads per account plus an upload rate limit. At greater scale, use shared rate-limit/slot state across API instances.

The signed Cloudinary download URL is created and fetched inside Express. Only the protected application file response reaches the browser. Trash retention consumes Cloudinary storage until a future, separately authorized permanent-deletion feature is added.

## Deliberate scope

The project organizes uploaded questions; it does not OCR files, predict exam questions, automatically grade answers, or guarantee the score target. Future-semester syllabi and exam dates are editable rather than invented. MongoDB persistence, Google verification and Cloudinary storage require real account configuration before use.
