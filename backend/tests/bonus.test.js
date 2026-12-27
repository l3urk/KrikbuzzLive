import { test } from "node:test";
import assert from "node:assert/strict";
import { supported } from "../src/alerts.js";
import { database } from "../src/db.js";
import { live } from "../src/live.js";
import { summarize, worker } from "../src/ai.js";
test("push only accepts HTTPS browser service endpoints", () => {
  assert.equal(supported("https://fcm.googleapis.com/send/123"), true);
  for (const url of [
    "http://fcm.googleapis.com/send",
    "https://example.org",
    "https://fcm.googleapis.com.example.org/x",
  ])
    assert.equal(supported(url), false);
});
test(
  "durable jobs recover after restart and highlights only use verified data",
  { skip: !process.env.TEST_DB },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    await db.init();
    const hub = live(db);
    t.after(async () => {
      hub.stop();
      await db.close();
    });
    for (let i = 1; i <= 10; i++)
      await hub.tick(0, () => ({ dismissal: "bowled" }));
    await worker(db, hub, async () => null)();
    assert.equal(
      (await db.query("select * from commentary where generated")).length,
      0,
    );
    await db.query("update commentary set retry=now()");
    await worker(db, hub, async (_, data) => ({
      lines: data.map((e) => ({
        seq: e.seq,
        text: e.bowler + " bowls " + e.batter + " out, bowled.",
      })),
    }))();
    assert.equal(
      (await db.query("select * from commentary where generated")).length,
      10,
    );
    await summarize(db, hub, async () => ({ indices: [0, 2, 99] }));
    assert.equal(
      (await db.query("select summary from innings"))[0].summary,
      null,
    );
    await summarize(db, hub, async () => ({ indices: [0, 1, 2] }));
    assert.equal(
      (await db.query("select summary from innings"))[0].summary.highlights
        .length,
      3,
    );
    const fresh = live(db);
    const next = await fresh.tick(0, () => ({ runs: 1 }));
    fresh.stop();
    assert.equal(next.innings, 2);
    assert.equal(next.seq, 11);
  },
);
