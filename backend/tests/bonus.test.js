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

import { alerts } from "../src/alerts.js";
import { generateVAPIDKeys } from "web-push";
import { randomBytes } from "node:crypto";
import { createApp } from "../src/app.js";
import request from "supertest";

test(
  "opted-in fan receives the correct wicket push payload only on a wicket",
  { skip: !process.env.TEST_DB },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    await db.init();
    const hub = live(db);
    const keys = generateVAPIDKeys();
    const opts = {
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
      VAPID_SUBJECT: "mailto:local-test@example.invalid",
    };
    const previous = Object.fromEntries(
      Object.keys(opts).map((k) => [k, process.env[k]]),
    );
    Object.assign(process.env, opts);
    const notifications = [];
    t.after(async () => {
      for (const k of Object.keys(previous)) {
        if (previous[k] === undefined) delete process.env[k];
        else process.env[k] = previous[k];
      }
      hub.stop();
      await db.close();
    });
    const api = request(
      createApp(
        {
          JWT_SECRET: process.env.JWT_SECRET,
          FRONTEND_URL: "http://localhost:5173",
        },
        db,
        (app, protect) => {
          hub.routes(app, protect);
          alerts(app, protect, db, hub, async (sub, payload) =>
            notifications.push({ sub, payload: JSON.parse(payload) }),
          );
        },
      ),
    );
    await hub.tick(0, () => ({ runs: 1 }));
    const {
      body: { token },
    } = await api
      .post("/api/auth/signup")
      .send({
        email: "push-test@example.invalid",
        password: "local-test123",
        name: "Push tester",
      })
      .expect(201);
    const subscription = {
      endpoint: "https://fcm.googleapis.com/fcm/send/local-test",
      keys: {
        p256dh: keys.publicKey,
        auth: randomBytes(16).toString("base64url"),
      },
    };
    await api
      .post("/api/matches/demo/alerts")
      .set("Authorization", "Bearer " + token)
      .send(subscription)
      .expect(200);
    await hub.tick(0, () => ({ runs: 1 }));
    assert.equal(notifications.length, 0);
    const e = await hub.tick(0, () => ({ dismissal: "bowled" }));
    const deadline = Date.now() + 2000;
    while (!notifications.length && Date.now() < deadline)
      await new Promise((r) => setTimeout(r, 10));
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].sub.endpoint, subscription.endpoint);
    const payload = notifications[0].payload;
    assert.equal(payload.seq, e.seq);
    assert.equal(
      payload.title,
      "Wicket! " + e.team + " " + e.score + "/" + e.wickets,
    );
    assert.ok(
      payload.body.includes(e.batter) && payload.body.includes(e.dismissal),
    );
  },
);
