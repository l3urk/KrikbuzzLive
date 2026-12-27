import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import WebSocket from "ws";
import { bridge } from "../src/bus.js";
import { live } from "../src/live.js";
import { database } from "../src/db.js";
test(
  "cross-instance Redis fan-out, no duplicate simulator writes",
  { skip: !process.env.TEST_DB || !process.env.REDIS_URL, timeout: 25000 },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    await db.init();
    const a = live(db),
      b = live(db);
    const server = createServer();
    b.attach(server, false);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const stopA = await bridge(process.env.REDIS_URL, a),
      stopB = await bridge(process.env.REDIS_URL, b);
    t.after(async () => {
      stopA();
      stopB();
      a.stop();
      b.stop();
      server.close();
      await db.close();
    });
    const ws = new WebSocket(
      "ws://127.0.0.1:" + server.address().port + "/ws?matchId=demo&since=0",
    );
    await once(ws, "open");
    await new Promise((resolve) => setTimeout(resolve, 100));
    const received = once(ws, "message");
    await a.tick();
    const [raw] = await received;
    assert.equal(JSON.parse(raw).seq, 1);
    await Promise.all([a.tick(), b.tick()]);
    assert.equal((await db.query("select seq from matches"))[0].seq, 1);
  },
);
