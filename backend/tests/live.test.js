import { test } from "node:test";
import { once } from "node:events";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { database } from "../src/db.js";
import { live } from "../src/live.js";
import WebSocket from "ws";
test(
  "50 clients, restart, replay and live order",
  { timeout: 25000, skip: !process.env.TEST_DB },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    await db.init();
    const hub = live(db),
      server = createServer();
    hub.attach(server, false);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(async () => {
      hub.stop();
      server.close();
      await db.close();
    });
    const ball = () => hub.tick(0, () => ({ runs: 1 }));
    await ball();
    await ball();
    async function connect(since) {
      const ws = new WebSocket(
        "ws://127.0.0.1:" +
          server.address().port +
          "/ws?matchId=demo&since=" +
          since,
      );
      const seq = [];
      ws.on("message", (msg) => seq.push(JSON.parse(msg).seq));
      await once(ws, "open");
      return { seq, ws };
    }
    const clients = await Promise.all(
      Array.from({ length: 50 }, () => connect(0)),
    );
    const start = Date.now();
    await ball();
    while (clients.some((c) => c.seq.length < 3) && Date.now() - start < 1000)
      await new Promise((r) => setTimeout(r, 5));
    for (const c of clients) assert.deepEqual(c.seq, [1, 2, 3]);
    console.log("All 50 delivered in ms", Date.now() - start);
    clients[0].ws.close();
    await ball();
    await ball();
    const c = await connect(3);
    await ball();
    await new Promise((r) => setTimeout(r, 150));
    assert.deepEqual(c.seq, [4, 5, 6]);
  },
);
