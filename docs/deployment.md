# Deployment

[The Vercel frontend](https://krikbuzz-live-ten-kappa.vercel.app) serves the React app. [Render](https://krikbuzz-live-kbhe.onrender.com) hosts Express, WebSockets and the simulator. Its root redirects to Vercel. Vercel forwards HTTP requests under `/api` to Render. The client connects directly to Render for HTTP and WebSockets. Give the Render origin to evaluators who append /api or /ws to a single URL. The static frontend can load while the free backend wakes up. Live data still needs Render.

Both deployments use this repository. Vercel builds from the repository root with Node 24, `npm ci --workspace=frontend --include=dev`, `npm run build --workspace=frontend` and output directory `frontend/dist`. Set `VITE_API_URL=https://krikbuzz-live-kbhe.onrender.com` in Vercel. Only the backend origin is public. Set `FRONTEND_URL=https://krikbuzz-live-ten-kappa.vercel.app` on Render to allow that origin, set `npm_config_workspace=backend` to scope installation and build to the API, and leave VITE_API_URL unset on Render. Vercel was deployed from uploaded source. For automatic updates, authorize the Vercel GitHub integration for this repository and link main in the project's Git settings.

Render connects to a dedicated Supabase PostgreSQL project and an Upstash Redis database in Singapore. Redis distributes event envelopes on `krik:demo:v1` over TLS. One hosted Node instance currently publishes and subscribes. PostgreSQL remains authoritative for replay and prediction settlement.

## Reproduce

1. Use Node 24, repository root, build command `npm ci --workspace=backend --include=dev && npm run build --workspace=backend`, start command `node backend/src/server.js` and health path `/api/health`.
2. Configure DATABASE_URL, a long random JWT_SECRET, FRONTEND_URL and GEMINI_API_KEY as private service settings. Use a pooled PostgreSQL session URL and a dedicated role with access to its own schema. On Supabase, set the role search path to cricket and give that role ownership of the cricket schema. The app verifies the pooler certificate against the bundled [Supabase root](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt). Startup runs repeatable migrations under an advisory lock. Never use the sample credentials in production.
3. Set AI_MODEL to a Gemini model supporting JSON generation. The demo uses gemini-flash-lite-latest. Supply VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT for opt-in Web Push. Use the same key pair across restarts. Never expose the private key to the browser.
4. REDIS_URL is optional for a single process. Configure the same TLS Redis URL on multiple instances for cross-instance events. Use dedicated infrastructure or separate channel names for unrelated deployments.
5. Deploy the tested revision. Verify the health endpoint, increasing demo sequence, browser assets, WebSocket replay and provider logs. For rollback, redeploy a known working revision after checking migration compatibility. Retain PostgreSQL data.

## Administration

Registration always creates a fan. To authorize an administrator, first verify the intended account owner independently. In the private database console, assign the role using the exact UUID returned on signup. No public route promotes users. For hosted Supabase use the cricket schema.

```sql
UPDATE cricket.users SET role = 'admin' WHERE id = '<verified-user-uuid>'::uuid;
```

Use the resulting account's bearer token for simulator operations. Restore the fan role with the same restricted update when testing is complete.

## Operations and monitoring

Free compute can sleep on inactivity. A restart resumes from the committed state and does not invent missed downtime deliveries. Cold starts are separate from steady-state delivery. Check the health endpoint before running a live performance probe. Storage grows with match history. Monitor database space, delivery intervals, pending commentary, Redis traffic and provider quotas. Avoid load tests while changing releases. Rotate exposed credentials in the provider and update the private service settings before revoking a working key.
