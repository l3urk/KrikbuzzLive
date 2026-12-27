# Contract decisions

The design uses a single Node process initially, with PostgreSQL as the source of truth. The following are acceptance targets, not implemented features.

- Auth must return token and user on signup and login. Use Bearer authorization on protected routes and check admin privileges server-side for simulation.
- Keep the demo ID stable across T20 cycles. Advance sequence on every delivery including extras. Advance the over on legal deliveries only. Append the delivery, score and outbox record in one transaction.
- Return every ball strictly after since in ascending order in the balls array. Internal paging must not truncate an evaluator request without an explicit limit.
- Subscribe before reading the committed high-water mark on /ws. Buffer incoming messages, replay through the mark, then drain in sequence and suppress duplicates. Test reconnects during active writes. Measure every delivery on 50 live clients against the one-second limit.
- Lock predictions against the same state row as the first delivery, even for an illegal ball. Enforce per-user uniqueness within match, cycle, innings and over. Settle once, using 10 for the exact bucket and 3 for an adjacent bucket.
- Enforce five chat messages per user per match per ten seconds. Reject abuse with HTTP 422 before broadcast.
- Queue commentary after persistence. Keep one result per sequence and visibly distinguish temporary fallback text. Ask returns an answer derived from stored data via allowlisted queries. Refuse unsupported questions.
- Prioritize mandatory requirements before multi-instance Redis fan-out, three-highlight summaries and bonus work.
