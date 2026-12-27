# Project status · 27 December 2026

[Vercel frontend](https://krikbuzz-live-ten-kappa.vercel.app) · [API and WebSocket base](https://krikbuzz-live-kbhe.onrender.com) · [Test contract](contract.md) · [Operations](deployment.md) · [Technical walkthrough](walkthrough.md)

## Verified on the public demo

A synthetic fan signed up, logged in and received 403 on the administrator endpoint. Health, match list, demo state and since-based history returned 200. Chat accepted a cricket question and blocked abuse with 422. A prediction returned 201, its duplicate returned 409 and the leaderboard returned 200. Ask returned the recorded batting and bowling leaders and refused a future outcome. The asynchronous Gemini worker produced persisted commentary.

### 50-client sample

Measured from the server timestamp just before commit to the final client receipt in an external Python probe. Clock differences can affect absolute times. The spread uses one client machine's clock. Each client checked contiguous sequence numbers.

| Sequence | Clients | First-to-last spread | Last receipt after event |
| --- | ---: | ---: | ---: |
| 151 | 50 | 100 ms | 204 ms |
| 152 | 50 | 80 ms | 158 ms |
| 153 | 50 | 60 ms | 141 ms |
| 154 | 50 | 95 ms | 161 ms |

Reconnecting with since=151 produced 152, 153, 154 in order. This short sample is specific to the measured deployment and network. It is not a latency guarantee. The probe is in scripts/fanout.py.

## Development and checks

- Phase 0 completed the npm workspaces, React/Vite and Express startup, health route and Compose configuration.
- Phases 1–3 covered PostgreSQL migrations and rollback, bcrypt and role checks, cricket extras, dismissals, free hits, innings transitions and chase completion.
- Phases 4–6 covered reconnect ordering, a 50-client local run, concurrent duplicate predictions, idempotent scoring, moderation failures and chat throttling.
- Phase 7 implemented queued Gemini commentary, deterministic answer validation and refusal tests.
- Phases 8–11 connected the match UI. Local Chromium checks at 375 and 1280 pixels covered account creation, predictions, Ask, scorecard and offline reload.
- Phase 12 verified delivery between two local hubs via Redis. The public deployment uses one Render instance with Upstash Redis. Upstash reported live PUBLISH and SUBSCRIBE commands.
- Phases 13–15 added isolated integration checks, live deployment, contract notes and walkthrough material. The bonus tests check push endpoint restrictions, durable commentary retries, restart recovery and validated highlights.

## Limitations

Browser speech support and notification permission vary. End-to-end microphone capture and actual receipt of a background push on a physical device have not been verified. Docker Compose is configured but the development runner did not provide Docker. Native PostgreSQL and Redis processes were used instead. Gemini can throttle or delay commentary. Local factual labels are not counted as generated text. Public free hosting can sleep while idle.

## Hosted Redis verification

The external probe now waits until each of the 50 clients has observed live traffic before selecting five common sequences. With Upstash enabled, deliveries 5992 through 5996 reached all 50 clients. The last receipts took 177, 373, 332, 267 and 146 ms respectively. Reconnection replayed 5994 through 5996 in order. Vercel served the frontend and Render handled the WebSocket. Upstash reported an active subscription and publishes.

The Gemini background model later returned HTTP 429. Matching outcomes can use cached Gemini wording with the current batter and bowler. Reused lines are marked in storage and in the UI. New model requests for chat and questions use AI_INTERACTIVE_MODEL with independent backoff. If moderation is unavailable, chat continues to fail closed.

## Split deployment verification

On 27 December 2026 the Vercel mobile client connected directly to Render and loaded its cached scorecard offline. The public fan-out probe measured sequences 6540–6544 on 50 simultaneous sockets. All 250 deliveries arrived in sequence, with a maximum measured time of 896 ms from the event timestamp. Reconnecting from 6541 returned 6542, 6543 and 6544 in order. These are observations from one run, not a latency guarantee. Run `URL=https://krikbuzz-live-kbhe.onrender.com python scripts/fanout.py` to repeat.

## Submission hardening

Expanded scorecard questions and model intent selection while constraining responses to stored facts. Added stricter commentary checks, refreshable cached AI patterns, a bounded background fallback to the already configured interactive model, and exact moderation-verdict caching. Batched prediction settlement into one SQL update and serialized each WebSocket broadcast once. Improved voice recording controls, notification permission handling, VAPID portability and offline shell cache cleanup. Added regression coverage for grounded questions, malicious model output, moderation caching, commentary validation, notification payloads and offline navigation.

The upgraded deployment delivered sequences 7601–7605 to all 50 simultaneous clients. All 250 event receipts were contiguous, maximum measured latency was 656 ms, and reconnecting from 7602 returned 7603–7605 in order. A 61-delivery sample contained a line for every delivery, with 60 AI-derived lines, including one freshly generated line from Gemini. The new live questions returned extras, named-batter figures, recent deliveries and a top scorer from the stored data, and refused an unrelated weather question. The recap endpoint returned three highlights. Mobile Chromium exercised the voice input interaction using a simulated recognition result. Physical microphone capture and delivery through a real push subscription remain unverified.

The final browser check retained a saved score while offline, explicitly marked updates paused and resumed live scores on reconnection. A synthetic DevTools push reached the actual deployed service worker and displayed a wicket notification, while a local integration test verified that an opted-in subscription receives the correct payload only on a wicket. These checks do not establish delivery through a third-party push network to a physical mobile device.

A CI smoke check once encountered a connection reset while the Vite container was starting, even though all unit and integration tests passed. The Compose frontend now has a real HTTP proxy health check and the smoke probe retries transient connection errors.
