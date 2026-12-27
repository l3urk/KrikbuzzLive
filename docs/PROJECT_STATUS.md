# Project status

## Phase 0 — repository setup

Implemented npm workspaces, Express health API, React connection screen, environment examples, service checks, Docker Compose and automated checks. Existing license preserved.

- Passed locally on Node 24 with lint, four Node tests and a Vite production build.
- Passed real PostgreSQL SELECT and Redis PING with local processes. Verified the health response through the frontend proxy.
- Chromium smoke checks passed at 375 and 1280 pixels for initial connection, failed request, retry and horizontal overflow.
- No known failing application tests. Docker Compose execution and hosted checks remain unverified locally. No production resources provisioned.
- No Gemini key is required for Phase 0. Model access and quota remain untested.

## Next

Phase 1 covers PostgreSQL migrations, constraints, indexes, seed data and restart-safe initialization. Phases 2–15 remain pending. Only the health route is implemented. See [contract decisions](contract.md).

Outstanding decisions include the submission deadline, handling of unfinished prediction overs and hosting availability during evaluation. Keep the initial budget at zero.

- Phase 1 passed database initialization, rollback and uniqueness tests on PostgreSQL.

- Phase 2 passed signup, login, duplicate, role escalation and bearer checks.

- Phase 3 passed tests for extras, dismissals, free hits, full innings and early chase.

- Phase 4 passed local 50-client delivery and replay. Added Supabase root certificate verification.

- Phase 5 passed duplicate race, locking, adjacent scoring and idempotent settlement.

- Phase 6 passed moderation, rejection, failure and rate-limit tests with stub moderation.

- Phases 7–11 passed grounded answer tests, mobile and desktop smoke tests, offline reload, and build. Hosted commentary confirmed.

- Phase 12 passed fan-out across two local hubs sharing PostgreSQL and Redis. Public service runs a single instance.
