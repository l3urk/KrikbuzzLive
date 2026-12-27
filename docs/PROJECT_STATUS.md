# Verification report

[Live demo](https://krikbuzz-live-ten-kappa.vercel.app) · [API health](https://krikbuzz-live-kbhe.onrender.com/api/health) · [API contract](contract.md) · [Deployment](deployment.md)

## Public deployment results

| Check | Recorded result |
| --- | --- |
| Concurrent WebSocket clients | 50 |
| Ordered delivery receipts | 250 / 250 |
| Maximum observed event-to-receipt latency | 656 ms |
| Reconnect replay | Sequences 7603–7605 in order from cursor 7602 |
| Commentary coverage | 61 / 61 sampled deliveries |
| AI-derived commentary | 60 / 61, including one fresh Gemini line |
| AI recap | Three highlights |

The fan-out probe measured five common sequences (7601–7605) across 50 simultaneous sockets. It compares server timestamps to client receipts; synchronized clocks matter. Results describe the measured workload.

## Functional verification

| Area | Successful checks |
| --- | --- |
| Authentication | Signup, login, server-side admin authorization |
| Match engine | Extras, dismissals, free hits, innings transitions and chase completion |
| Realtime | Ordered replay, reconnect, local cross-instance Redis delivery and hosted fan-out |
| Predictions | Duplicate prevention, locking, idempotent settlement and leaderboard |
| Fan chat | Cricket message accepted, abuse blocked, rate limits and fail-closed moderation |
| AI answers | Batting and bowling leaders, extras, named-batter figures, recent deliveries and unsupported-question refusal |
| Offline PWA | Cached score retained offline, stale indicator and live updates resumed on reconnect |
| Voice and alerts | Simulated speech recognition in mobile Chromium; synthetic push displayed by deployed service worker; wicket-only payload verified in local integration |

Voice and alert checks cover browser interaction and notification logic; physical microphone capture and real-device push delivery are outside the verified scope.

## Engineering verification

- Unit and integration coverage includes cricket rules, transaction rollback, restart recovery, authorization, replay, predictions, moderation, grounded AI answers and commentary validation.
- GitHub Actions runs lint, unit tests, integration tests, production build and Docker Compose smoke checks, with frontend HTTP health checks and retry handling.
- Responsive Chromium checks covered 375 px and 1280 px layouts.
- Hosted Redis distributes live events; PostgreSQL provides durable replay.
- AI generation uses validated cached patterns, independent model backoff and durable retries. Cached wording is labeled separately from factual fallback.

See [architecture](../ARCHITECTURE.md) and [technical walkthrough](walkthrough.md) for design details.
