<div align="center">

# 🏏 Krikbuzz Live

**A real-time cricket match centre with AI commentary, fan predictions and live chat.**

[Live demo](https://krikbuzz-live-ten-kappa.vercel.app) · [API health](https://krikbuzz-live-kbhe.onrender.com/api/health) · [Architecture](ARCHITECTURE.md) · [API reference](docs/contract.md)

[![Phase checks](https://github.com/l3urk/KrikbuzzLive/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/l3urk/KrikbuzzLive/actions/workflows/check.yml)

React · Vite · Node.js 24 · Express · PostgreSQL · Redis · Gemini

</div>

## Overview

Follow a simulated T20 between Mumbai Tides and Delhi Kites. The demo cycles continuously while the backend is active. Signed-out visitors can watch, inspect the scorecard and ask questions. Sign in to predict the next over, chat, and opt into wicket alerts.


## Feature status

| Feature | Status | Evidence |
| --- | --- | --- |
| Authentication and roles | Implemented | Signup, login, admin authorization |
| Ball-by-ball simulation | Implemented | Extras, free hits, dismissals, chase completion |
| Realtime score and replay | Verified | 50 simultaneous sockets; ordered reconnect |
| Predictions and leaderboard | Verified | Duplicate prevention and idempotent scoring |
| Fan chat | Verified | Moderation, throttling, fail-closed behavior |
| AI commentary | Implemented | Durable generation, validated cache and fallback |
| Ask the match | Verified | Grounded statistics and unsupported-question refusal |
| AI recap | Verified | Three stored-fact highlights |
| Offline PWA | Verified | Cached score and reconnect in Chromium |
| Voice and wicket alerts | Partially verified | Simulated recognition and push; physical device unverified |

## Performance evidence

| Metric | Recorded result |
| --- | --- |
| Concurrent WebSocket clients | 50 |
| Ordered event receipts | 250 / 250 |
| Maximum observed event-to-receipt latency | 656 ms |
| Commentary coverage | 61 / 61 sampled deliveries |
| AI-derived commentary | 60 / 61, including one fresh Gemini line |

These are recorded samples, not guarantees. See [verification notes](docs/PROJECT_STATUS.md) for methodology and limitations.

## Test logins

| Role | How to access |
| --- | --- |
| Visitor | Open the live demo; no login required |
| Fan | Create a fresh account, e.g. `reviewer-unique@example.com`, with a unique password of at least eight characters; then use the same credentials to log in |
| Administrator | On a controlled local database, promote a verified test account using the procedure in [Deployment](docs/deployment.md#administration) |

No shared production administrator password is published. The example fan email is illustrative, not a pre-seeded account.

## Evaluator walkthrough

1. Open the match in two tabs. Watch the same delivery appear in both. Open the scorecard to compare batter and bowler figures.
2. Choose **Sign in → New here? Create account**. Use a test email and a unique password of at least eight characters. No email confirmation is needed.
3. Pick a bucket before the target over starts. Open the leaderboard after six legal deliveries. Exact picks earn 10, adjacent picks 3, others 0.
4. Ask “Who is the top scorer?”, “How many extras?”, or “Who will win tomorrow?” to compare a grounded answer with a refusal. Use the microphone and Listen controls on browsers with speech support.
5. After the first online visit, switch to offline mode and reload. The last saved score is marked stale. Return online to resume. Wicket notifications require HTTPS, a supported browser, permission and an active subscription.

## Quick start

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

## Environment configuration

Copy [`.env.example`](.env.example) to `.env` for native development.

| Variables | Purpose |
| --- | --- |
| DATABASE_URL, REDIS_URL | PostgreSQL persistence and Redis fan-out |
| JWT_SECRET, JWT_EXPIRES_IN | Authentication signing and expiry |
| PORT, FRONTEND_URL, BACKEND_URL | Service ports and origins |
| GEMINI_API_KEY, AI_MODEL, AI_INTERACTIVE_MODEL | Private AI credentials and model selection |
| SIMULATOR_ENABLED, SIMULATOR_INTERVAL_MS, MATCH_ID | Demo configuration |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT | Optional browser push |
| NODE_ENV, LOG_LEVEL | Runtime configuration |

For hosted frontend builds, set VITE_API_URL to the public backend origin. Keep secrets server-side.

## AI usage log

This is a functional usage record, not a complete timestamped prompt transcript.

| AI usage | Inputs / purpose | Guardrails and verification |
| --- | --- | --- |
| Development assistance (ChatGPT) | Implementation, debugging, tests, deployment and documentation | Repository checks and recorded browser/API probes |
| Gemini commentary | Delivery facts to generate wording | Validate outcome, names and numbers; retry or labeled fallback |
| Gemini Ask | Select a verified answer to a cricket question | Deterministic statistics; invalid selections rejected |
| Gemini moderation | Classify fan messages | Rate limit, reject abuse, fail closed if unavailable |
| Gemini recap | Select three stored facts | Validate selections before publishing |

Background and interactive models use separate backoff; cached AI wording is labeled. See [technical walkthrough](docs/walkthrough.md) for details.

## Testing and verification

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

## Documentation

| Document | Purpose |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System diagram, logical data model and trade-offs |
| [API contract](docs/contract.md) | HTTP routes, WebSocket events and errors |
| [Deployment](docs/deployment.md) | Hosting, configuration and administration |
| [Technical walkthrough](docs/walkthrough.md) | Transactions, replay, AI and scaling |
| [Project status](docs/PROJECT_STATUS.md) | Test evidence and known limitations |

## Deployment and limitations

Frontend: Vercel. Backend: Render. Database: Supabase PostgreSQL. Fan-out: Upstash Redis. The repository uses main as the default review branch and develop as the development branch. Keep both on the same reviewed revision for submission. Free hosting can sleep; Gemini quotas can delay fresh generation; physical microphone and real-device push delivery remain unverified.
