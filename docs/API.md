# API reference

Base path: `/api`. Requests go through the Next.js origin. JSON responses use `Cache-Control: private, no-store`. All state-changing requests must include the exact `Origin` configured as `WEB_ORIGIN` and the session cookie. The browser supplies both automatically for same-origin requests.

## Authentication

| Method/path                 | Result                                                                   |
| --------------------------- | ------------------------------------------------------------------------ |
| `GET /health`               | Public readiness response after application startup                      |
| `GET /auth/google`          | Start Google flow; save state/nonce/PKCE verifier in session             |
| `GET /auth/google/callback` | Verify flow and identity, then redirect to planner or a safe login error |
| `GET /auth/me`              | `{ user: { id, name, email } }`; requires approved signed-in account     |
| `POST /auth/logout`         | Destroy session, clear cookie; 204                                       |

## Planner

`GET /planner` returns `{ state, revision }`. A new user has `state: null` and revision `0`; the frontend initializes the supplied routine.

`PUT /planner` accepts `{ state, revision }` with a version-2 workspace validated by `packages/shared/src/validation.ts`. Returns `{ revision }`. Dates use `YYYY-MM-DD`. All account-specific keys are taken from the session; clients cannot choose another owner. A stale revision returns 409. Legacy version-1 backup files are upgraded by the frontend import tool before saving.

## Papers

| Method/path                                  | Input/result                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `GET /papers?semester=4&q=OS&page=0&trash=0` | Semester 1–8 required; literal metadata search up to 100 characters; 50 records per zero-based page; `{ papers, hasMore }` |
| `POST /papers`                               | Multipart form described below; 201 new paper or 200 existing retry                                                        |
| `PATCH /papers/:id`                          | `{ action: "edit", metadata: {...} }`, `{ action: "trash" }` or `{ action: "restore" }`; returns `{ paper }`               |
| `GET /papers/:id/file`                       | Stream owned, non-trashed original; inline preview                                                                         |
| `GET /papers/:id/file?download=1`            | Stream with attachment disposition                                                                                         |

Multipart fields: `file`, UUID `uploadId`, `semester`, `title`, `subjectName`, `courseCode`, `examYear`, `paperType` (`Regular`, `Partial`, `Other`). Title is required. Limits and accepted types are in the shared paper schema; each request contains exactly one file. The frontend uploads batches sequentially and keeps retry IDs stable.

Public paper fields: `id`, `semester`, `title`, `subjectName`, `courseCode`, `examYear`, `paperType`, `filename`, `contentType`, `size`, `createdAt`, `trashedAt`. Cloudinary IDs, ownership fields and secrets are omitted. Missing and foreign-owned paper IDs both return 404.

## Errors

| Status | Meaning                                              |
| ------ | ---------------------------------------------------- |
| 400    | Invalid metadata, workspace, multipart or JSON       |
| 401    | No approved authenticated account                    |
| 403    | Incorrect/missing mutation Origin                    |
| 404    | Missing or inaccessible resource                     |
| 409    | Planner revision conflict or unsupported legacy save |
| 413    | File or JSON body too large                          |
| 415    | File signature/extension unsupported or mismatched   |
| 429    | Sign-in/upload rate or concurrency limit             |
| 503    | Generic provider/database failure; retry later       |

Errors use `{ error: "safe user-facing message" }`. Raw provider errors, tokens and credentials are not returned. Session/OAuth middleware failures also flow through the error handler.
