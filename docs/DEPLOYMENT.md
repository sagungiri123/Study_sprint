# Private Node hosting

This edition needs a conventional Node runtime for Next.js and Express plus outbound access to MongoDB, Google and Cloudinary. The existing ChatGPT Sites Workers host is not the deployment target for this standalone stack. No new host has been configured or published by this source conversion.

## Simplest deployment shape

Run both long-lived Node services on one private server behind an HTTPS reverse proxy:

- Public HTTPS origin routes to Next.js port 3000.
- Next.js proxies `/api/*` to Express port 4000.
- Keep port 4000 private using the host network/firewall or service network.
- MongoDB may run separately in Atlas. Cloudinary stores paper assets.

Use a private source repository. Place provider secrets in host-managed environment variables or restricted API `.env`; the application reads `apps/api/.env` if present. Never include real env files in a build archive.

## Environment and build

Configure production values before the build/start:

```dotenv
NODE_ENV=production
WEB_ORIGIN=https://your-private-planner.example
GOOGLE_REDIRECT_URI=https://your-private-planner.example/api/auth/google/callback
ALLOWED_GOOGLE_EMAILS=your.actual.account@gmail.com
```

Also supply the MongoDB URI/database, stable session secret, Google client keys and Cloudinary keys. Register the exact production Google callback. Set `API_PROXY_ORIGIN` for the frontend to the API's private reachable origin, normally `http://127.0.0.1:4000` on one server.

```sh
npm ci --include=dev
npm run setup:check
npm run typecheck
npm test
npm run build
npm start
```

Next.js rewrites are created at build time. Rebuild when `API_PROXY_ORIGIN` changes and keep the runtime value identical for server-rendered identity checks. The web start command defaults to loopback; if a container/host requires all interfaces, run `npm start -- --host 0.0.0.0`. The Express production entry binds all interfaces, so keep its service port private.

## HTTPS proxy trust

Set `TRUST_PROXY_HOPS` to the actual count of trusted proxy hops between the visitor and Express. For example, a single HTTPS reverse proxy followed by Next's API proxy is normally two hops. A different platform can add more. Verify the host's forwarded-header behavior rather than copying a count blindly; deny direct access to Express so untrusted visitors cannot forge proxy information.

This setting is needed so Express recognizes HTTPS and sets the Secure session cookie behind proxies. The localhost default is `0`. Production sign-in cannot stay logged in if the host forwards HTTPS incorrectly. Verify `HttpOnly`, `Secure`, `SameSite=Lax` and the expected cookie domain/path after deployment.

## Before using your own account

1. Check unauthenticated `/` goes to login and `/api/planner` returns 401.
2. Sign in as the allowlisted owner; complete a topic, reload, and confirm it stays saved.
3. Upload a small paper, preview/download it, trash it, and restore it.
4. Try a second unapproved Google account; access must be denied.
5. Copy a paper route into an unsigned-in browser; it must not return the file.
6. Run the real MongoDB integration test against a dedicated test server before relying on the deployment.

The allowlist is the application access gate, not search-engine obscurity. Use the host's private-network/access controls too if you need the login page itself hidden. Do not enable public sharing or widen the allowlist until the owner approves. Monitor provider quotas; files are proxied through the API, so the Node host handles download bandwidth.

For multiple API instances, keep the session secret/database consistent. MongoDB sessions and revision checks already support shared persistence. The in-process rate and upload-slot limits are per instance; replace them with a shared limiter if scaling out. Back up MongoDB and retain original question files independently.
