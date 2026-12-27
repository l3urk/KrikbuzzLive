# Krikbuzz Live

[Open the match centre](https://krikbuzz-live-ten-kappa.vercel.app) · [API and WebSocket base](https://krikbuzz-live-kbhe.onrender.com) · [Health](https://krikbuzz-live-kbhe.onrender.com/api/health) · [Demo score](https://krikbuzz-live-kbhe.onrender.com/api/matches/demo) · [Walkthrough](docs/walkthrough.md)

Follow a simulated T20 between Mumbai Tides and Delhi Kites. The demo cycles continuously while the backend is active. Signed-out visitors can watch, inspect the scorecard and ask questions. Sign in to predict the next over, chat, and opt into wicket alerts.

## Try it

1. Open the match in two tabs. Watch the same delivery appear in both. Open the scorecard to compare batter and bowler figures.
2. Choose **Sign in → New here? Create account**. Use a test email and a unique password of at least eight characters. No email confirmation is needed.
3. Pick a bucket before the target over starts. Open the leaderboard after six legal deliveries. Exact picks earn 10, adjacent picks 3, others 0.
4. Ask “Who is the top scorer?”, “How many extras?”, or “Who will win tomorrow?” to compare a grounded answer with a refusal. Use the microphone and Listen controls on browsers with speech support.
5. After the first online visit, switch to offline mode and reload. The last saved score is marked stale. Return online to resume. Wicket notifications require HTTPS, a supported browser, permission and an active subscription.

## Run locally

Requires Node 24 and npm, or Docker Compose v2. The repository uses npm workspaces and one lockfile.

```sh
docker compose up --build
```

Open http://localhost:5173. Ports 3000, 5432 and 6379 are bound to loopback. Stop with `docker compose down`. Local database volumes persist. For native development use the following on a fresh checkout.

```sh
npm ci
cp .env.example .env
docker compose up -d --wait postgres redis
node backend/src/check-services.js
npm run dev
```

Vite proxies HTTP and WebSocket traffic to Express. For the production shell including offline mode, run `VITE_API_URL=http://localhost:3000 npm run build`, start the backend with `npm start -w backend`, and in another terminal run `npm exec -w frontend -- vite preview --port 5173`. Visit http://localhost:5173. Use a fresh local JWT_SECRET. Backend-only GEMINI_API_KEY enables generation, question phrasing and chat moderation. Without Gemini, the score, factual commentary, predictions and deterministic answers remain available. Chat fails closed with 503 when no moderation decision is available. Optional VAPID settings enable browser push. Never commit credentials or expose them via VITE_ variables.

## Verify

```sh
npm run check
npm run integration
```

The first runs lint, unit tests and the production build. Database tests are skipped in that pass. The integration runner requires local PostgreSQL with schema creation rights and local Redis. It uses a separate randomly named schema for each suite and removes that schema on exit. Use a dedicated local Redis for tests.

For fan-out testing, use Python 3.11+ and websockets 16 with synchronized clocks. Set URL to a running instance you control. The default is localhost.

```sh
python -m pip install websockets==16.0
URL=http://127.0.0.1:3000 python scripts/fanout.py
```

The probe opens 50 sockets, waits for shared sequences, compares receipt times to server timestamps and reconnects from an earlier cursor. [Recorded checks](docs/PROJECT_STATUS.md) · [HTTP and WebSocket API](docs/contract.md) · [Deployment](docs/deployment.md)
