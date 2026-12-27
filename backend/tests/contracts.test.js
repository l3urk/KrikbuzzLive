import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "../src/db.js";
import { createApp } from "../src/app.js";
import { predictions, settle } from "../src/predictions.js";
import { live, base } from "../src/live.js";
import request from "supertest";
test(
  "fan contract, race, settlement and history",
  { skip: !process.env.TEST_DB },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    await db.init();
    const hub = live(db, settle);
    t.after(async () => {
      hub.stop();
      await db.close();
    });
    const api = request(
      createApp(
        {
          JWT_SECRET: process.env.JWT_SECRET,
          FRONTEND_URL: "http://localhost",
        },
        db,
        (app, p) => {
          hub.routes(app, p);
          predictions(app, p, db);
        },
      ),
    );
    const {
      body: { token },
    } = await api
      .post("/api/auth/signup")
      .send({
        email: "test@example.org",
        password: "localpassword",
        name: "Raj",
      })
      .expect(201);
    const post = (url, data) =>
      api
        .post(base + url)
        .set("Authorization", "Bearer " + token)
        .send(data);
    await post("/simulate", {}).expect(403);
    const tick = () => hub.tick(0, () => ({ runs: 1 }));
    await tick();
    const predict = () =>
      post("/predictions", { innings: 1, over: 2, bucket: "6-10" });
    const statuses = (await Promise.all([predict(), predict()]))
      .map((r) => r.status)
      .sort();
    assert.deepEqual(statuses, [201, 409]);
    let e;
    for (let i = 1; i < 12; i++) e = await tick();
    await db.tx((q) => settle(q, e));
    assert.equal(
      (await api.get(base + "/leaderboard")).body.leaderboard[0].points,
      10,
    );
    assert.deepEqual(
      (await api.get(base + "/balls?since=10")).body.balls.map((b) => b.seq),
      [11, 12],
    );
    await predict().expect(409);
  },
);
