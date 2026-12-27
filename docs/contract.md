# HTTP and WebSocket contract

Use `https://krikbuzz-live-kbhe.onrender.com` for HTTP and `wss://krikbuzz-live-kbhe.onrender.com` for WebSockets. Vercel also forwards HTTP requests under `/api`. All payloads are JSON. Authenticated requests use `Authorization: Bearer <token>`. Tokens are signed and limited to 24 hours. The application checks the current database role on protected requests. Client role fields are ignored.

| Method and route | Input | Success |
| --- | --- | --- |
| GET /api/health | None | 200, exactly {"status":"ok"} |
| POST /api/auth/signup | email, password, name | 201, token and user |
| POST /api/auth/login | email, password | 200, token and user |
| GET /api/matches | None | matches array |
| GET /api/matches/demo | None | id, seq, state, running, due |
| GET /api/matches/demo/balls?since=0 | Optional limit 1–5000 | balls in ascending order, strictly after since. Omit limit for all later events |
| POST /api/matches/demo/predictions | Auth, numeric innings and over, bucket string 0-5, 6-10 or 11+. Optional cycleId | 201, accepted |
| GET /api/matches/demo/leaderboard | None | leaderboard by points then exact predictions, earliest submission and ID |
| GET /api/matches/demo/chat | None | 60 most recent messages, oldest to newest |
| POST /api/matches/demo/chat | Auth, text | 201, moderated message |
| POST /api/matches/demo/ask | question | 200, answer |
| POST /api/matches/demo/simulate | Admin, action start, resume, pause or stop | running flag |
| GET /api/matches/demo/summary | None | Most recent three-highlight recap or null |
| GET /api/matches/demo/alerts | Push configured | VAPID public key |
| POST or DELETE /api/matches/demo/alerts | Auth, browser subscription or endpoint | Subscribe for current cycle or remove |

The only seeded match is demo. Errors include 400 for invalid fields, 401 for invalid credentials, 403 for an insufficient role, 409 for duplicate or closed predictions, 422 for blocked chat, 429 for throttling and 503 if moderation cannot decide.

Open `/ws?matchId=demo&since=151` over WSS on the hosted service. The stream sends the missed deliveries before live ones. Filter by type. Ball events include seq, matchId, cycleId, innings, over, ball, runs, extras, totalRuns, isLegal, wicket, score and wickets. Only ball events advance the replay cursor. Commentary is keyed by seq. Chat, summary and leaderboard_update are separate event types.

The legal delivery count determines the over display. Predictions use one-based over numbers. As soon as any delivery is attempted in over 1, predict over 2. Only one cycle is active. The permanent sequence is independent of cycle-local predictions.
