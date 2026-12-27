# Technical walkthrough

## What happens when the next ball arrives?

A Node timer checks whether the demo is due. PostgreSQL locks the match row with FOR UPDATE SKIP LOCKED. A second simulator can skip a locked row and will see a future due time after commit. The winner computes a pure delivery transition on the loaded state. It persists the innings, next sequence, ball, fallback line, outbox and any settlement together. A rollback leaves no half-updated score or missing sequence. On restart the process loads the saved row instead of resetting the game.

The sequence advances for every delivery, even a wide. Overs use the legal count divided into groups of six. A no-ball adds an extra, can also score batter runs and sets a free hit. Byes advance the legal count but do not add batter runs. Run outs do not give the bowler a wicket. A chase can finish on an illegal delivery. A new match has its own cycle UUID and resets the leaderboard, while the demo sequence keeps increasing.

## How does a reconnecting fan catch up?

A fan last saw 151. The hub first starts buffering events for that connection. It reads a committed upper bound of 154 and replays 152, 153 and 154 from the database in ascending pages. A simultaneous 155 waits in the buffer. The hub drains the buffer, ignores duplicates at or below the cursor and then delivers live messages. A gap closes the connection so the client can retry with its last valid sequence. Ping and pong detect stale sockets. An overloaded socket must reconnect instead of growing an unbounded send queue.

Publishing is at least once. A crash after broadcasting and before deleting the outbox entry can resend a message. The hub deduplicates outbox IDs and both hub and UI reject stale ball sequences. Redis only distributes events between servers. PostgreSQL remains the source for replay. Redis Pub/Sub cannot replay lost messages on its own.

## How do you prevent double predictions?

The prediction and simulator transactions take the same match lock. A wide starts an over even though the legal count is unchanged. The database key includes fan, cycle, innings and over. A second concurrent insert conflicts. Scoring only updates null points, and the leaderboard aggregates settled rows. Running settlement twice cannot double the points. Incomplete final overs are excluded.

## What stops the AI inventing scores?

The server reads the active cycle and sequence, then retrieves only deliveries from that cycle up to the captured sequence. Supported questions map to deterministic aggregations. The answer can only be one of the server-composed strings. Gemini returns a choice index, never SQL or authoritative figures. Unsupported questions get a refusal. Ties include all leaders. The innings recap uses the same selection pattern with exactly three stored facts.

Commentary differs. A worker leases pending lines in batches, sends delivery fields only, validates the sequence and numeric references, and publishes generated text separately. The score does not await inference. Invalid output, provider overload and interruptions leave durable retry work. Generative wording can still be imperfect. The UI labels temporary lines as ball data.

Chat is stricter. Acquire a per-user row lock, enforce five attempts in ten seconds, reject obvious abuse, then ask Gemini. Only approved text is stored and broadcast. The model call is outside the database lock. Ambiguous failures return 503.

## Scaling strategy for 100,000 concurrent fans

At this target scale, socket capacity, memory and outbound bandwidth drive the gateway design. A 1.5 KB event delivered to 100,000 sockets costs about 150 MB of outbound payload per ball, before transport overhead. At one delivery every three seconds that is about 50 MB/s. A reconnect storm adds database pressure and can be worse than steady traffic.

Separate WebSocket gateways behind a load balancer, serialize compact events once, distribute over Redis, and keep bounded queues. Cache recent sequence ranges and snapshots, stagger reconnects with jitter and use read replicas with a consistent replay boundary. Keep the simulator single-writer. Partition history by match and time. Isolate AI work and quotas from the scoring pool. Track p99 delivery latency, event loop lag, reconnect rate, outbox age, AI backlog, pool wait and memory per connection. The 50-client result does not establish capacity at 100,000.

## Handling provider quotas

A commentary cache groups generated wording by delivery kind, batter runs, extras, total runs, dismissal, legality and wicket. It replaces both player names and rejects mismatched figures and context-dependent phrases. The UI marks reused wording as cached. This is not a fresh inference for each repeated outcome. Unmatched deliveries stay eligible for batch generation. Interactive requests use a separately configured Gemini model so a background model cooldown does not suspend moderation. Project-wide limits can still apply.

## Expanded Ask and latency improvements

Named batting and bowling statistics, innings-scoped scores, over totals, extras, dot balls and recent delivery summaries are calculated from the same captured sequence. For cricket-specific paraphrases, Gemini can choose one verified fact or decline. Its output is an integer selector, and invalid choices cannot introduce text or numbers into the answer.

The commentary worker validates both player names and the outcome before storing new lines. The cache refreshes every minute to incorporate newly generated patterns and publishes recent updates through the shared outbox. When the dedicated Gemini model is throttled, it can use the interactive model at most once per fifteen minutes for commentary and once per thirty minutes for an innings recap. This limits interference with fan requests. Exact AI moderation verdicts are cached for five minutes, with bounded storage and coalesced concurrent repeats. Novel messages still require a moderation decision.

The live hub serializes each outgoing event once and caps its per-connection replay buffer. Scoring an entire completed over uses one set-based database update. These changes reduce serialization and database round trips under load.
