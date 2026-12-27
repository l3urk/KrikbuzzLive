# Architecture

[Home](README.md) · [API contract](docs/contract.md) · [Technical walkthrough](docs/walkthrough.md)

## System overview

```mermaid
flowchart LR
  Fan["Browser / PWA"] -->|"HTTPS"| UI["React + Vite / Vercel"]
  Fan <-->|"REST + WebSocket"| API["Express / Render"]
  API --> DB[("PostgreSQL / Supabase")]
  Sim["T20 simulator"] --> DB
  DB --> Outbox["Durable outbox"]
  Outbox --> Hub["WebSocket hub"]
  Hub <-->|"Pub/Sub"| Redis[("Upstash Redis")]
  Hub --> Fan
  DB --> Worker["AI commentary worker"]
  Worker <-->|"Validated generation"| Gemini["Gemini"]
  API <-->|"Moderation / fact selection"| Gemini
  Worker --> DB
  API --> Push["Web Push"]
  Push --> Fan
```

PostgreSQL is authoritative. Redis is an event distribution mechanism, not a durable replay store. The hosted deployment currently uses one backend instance; multi-instance delivery was tested locally.

## Logical data model

The diagram describes domain relationships rather than exact SQL table and column names.

```mermaid
erDiagram
  USER ||--o{ PREDICTION : submits
  USER ||--o{ CHAT_MESSAGE : writes
  USER ||--o{ PUSH_SUBSCRIPTION : opts_in
  MATCH ||--o{ CYCLE : runs
  CYCLE ||--o{ DELIVERY : contains
  CYCLE ||--o{ PREDICTION : scopes
  CYCLE ||--o{ PUSH_SUBSCRIPTION : scopes
  MATCH ||--o{ CHAT_MESSAGE : hosts
  DELIVERY ||--o| COMMENTARY : describes
  MATCH ||--o{ OUTBOX_EVENT : publishes
```

| Logical entity | Key information / invariant |
| --- | --- |
| User | Identity, password hash and database-controlled role |
| Match | Current state, permanent sequence, simulator due time |
| Cycle | Match iteration UUID; separates successive games |
| Delivery | Match sequence, cycle, innings, over, runs, extras, legality and wicket |
| Prediction | Unique fan + cycle + innings + over; nullable settled points |
| Chat message | Author and approved text |
| Commentary | Delivery sequence, generated or fallback wording and retry state |
| Outbox event | Durable publication work committed alongside state |
| Push subscription | Opted-in browser endpoint scoped to the active cycle |

## Delivery and replay

```mermaid
sequenceDiagram
  participant S as Simulator
  participant D as PostgreSQL
  participant H as Hub
  participant C as Client
  S->>D: Lock match and compute next delivery
  S->>D: Commit score, delivery, settlement and outbox
  D-->>H: Outbox publication
  H-->>C: Ball event with sequence
  C->>H: Reconnect with last valid sequence
  H->>D: Read committed replay boundary and missed balls
  D-->>H: Ordered history
  H-->>C: Replay then buffered live events
```

The simulator locks the match row and advances the permanent sequence for every attempted delivery. Legal-ball counts determine overs. Prediction submission uses the same match lock; unique keys prevent duplicate submissions. Settlement updates only unsettled rows. A failed transaction cannot expose a partial score.

The hub buffers concurrent events during replay, rejects duplicates and closes on gaps or excessive queue growth. Outbox publication is at least once; sequence checks make repeated deliveries harmless to the score UI.

## AI and security boundaries

- Commentary runs asynchronously so model latency cannot block scoring. Validate player names, numeric references and delivery outcomes; persist retry work and label cached or factual fallback lines.
- Ask computes facts from the captured cycle and sequence. Gemini selects among server-composed answers; it cannot execute SQL or invent authoritative scores.
- Recaps select three stored facts. Chat applies rate limits and moderation before persistence; unavailable moderation fails closed.
- Passwords use bcrypt; signed tokens identify users and protected operations check current database roles. Registration cannot grant administrator access.
- Private Gemini, database, JWT and VAPID credentials stay on the backend. Browser push is opt-in.

## Trade-offs

| Decision | Benefit | Cost / mitigation |
| --- | --- | --- |
| PostgreSQL transactions and outbox | Atomic scoring and durable recovery | More database work; batch settlement and publication |
| WebSocket rather than polling | Low-latency fan updates | Persistent connections; heartbeat and bounded queues |
| Redis Pub/Sub | Simple cross-instance fan-out | No durable replay; recover from PostgreSQL |
| Deterministic AI answers | Reliable statistics and refusals | Narrower question coverage than unrestricted generation |
| Async AI and cached wording | Score remains responsive under quota pressure | Some commentary is reused or delayed; label provenance |
| Free-tier split hosting | Low operating cost | Cold starts and quotas; static UI and explicit stale state |
| PWA cache | Read last saved score offline | No live data offline; mark stale and reconnect |

## Scaling strategy

A recorded 50-client sample received 250 ordered deliveries with maximum measured latency of 656 ms. The measured sample establishes the tested 50-client workload. At 100,000 fans, a 1.5 KB event every three seconds implies roughly 50 MB/s outbound payload before overhead. Future scaling would separate WebSocket gateways, cache recent replay ranges, stagger reconnects, partition history and isolate AI workloads. Monitor p99 latency, outbox age, database pool wait, reconnect rates and AI backlog.

See [deployment](docs/deployment.md) for configuration and [project status](docs/PROJECT_STATUS.md) for verification evidence and test scope.
