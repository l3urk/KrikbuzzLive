# KrikbuzzLive

A mobile-first cricket match centre. This initial milestone checks connectivity between a React client and an Express API. The simulator and match features are still in development.

## Run locally

With Docker Compose v2, run `docker compose up --build` from the repository root. Visit [the frontend](http://localhost:5173) and [the API](http://localhost:3000/api/health). Stop with `docker compose down`. PostgreSQL and Redis use persistent local volumes and loopback ports. The credentials in Compose are local examples only.

For development with Node.js 24 and npm, run the following from the root.

```sh
npm ci
cp .env.example .env
docker compose up -d --wait postgres redis
node backend/src/check-services.js
npm run dev
```

Skip the copy if you already have a local environment file. The web servers can run without the databases in this milestone. Vite proxies /api to Express. The connectivity badge checks the API only. Use the service check for PostgreSQL and Redis.

## Verify

Run `npm run check` for linting, backend tests and a production frontend build. The Compose smoke test additionally checks database connections and the frontend proxy. The only implemented endpoint is anonymous `GET /api/health`, returning `{"status":"ok"}`.

Keep secrets in backend environment variables. Never prefix a secret with VITE_. The optional `node scripts/check-gemini.js` checks model listing with GEMINI_API_KEY without generating content or printing the key. No Gemini credential is needed to start the app.

## Development

Use small feature branches from develop. Run the checks and update [project status](docs/PROJECT_STATUS.md) before merging. Keep main stable. See the [contract decisions](docs/contract.md) for the upcoming tests.
