import { WebSocketServer } from "ws";
import { play, start, roll } from "./engine.js";
import { fail } from "./auth.js";
import { z } from "zod";
export const base = "/api/matches/demo";
export const cursor = z.coerce.number().int().min(0).max(2147483647);
export const match = async (q, lock = false) =>
  (
    await q(
      "select * from matches where id='demo'" + (lock ? " for update" : ""),
    )
  )[0];
export const queue = async (q, event) =>
  q("insert into outbox(payload) values($1)", [event]);
export function live(db, settle = async () => {}) {
  const hub = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  let busy = false,
    publishing = false;
  const jobs = [];
  let notify = async () => {};
  const onDelivery = (fn) => {
    notify = fn;
  };
  let publish = null;
  const seen = new Set();
  const link = (fn) => {
    publish = fn;
  };
  function local(row) {
    if (seen.has(row.id)) return;
    seen.add(row.id);
    if (seen.size > 1000) seen.delete(seen.values().next().value);
    broadcast(row.payload);
  }
  function deliver(ws, e, encoded) {
    if (ws.readyState !== 1) return;
    if (ws.bufferedAmount > 4000000)
      return ws.close(1013, "Reconnect with since");
    if (e.type === "ball") {
      if (e.seq <= ws.last) return;
      if (e.seq !== ws.last + 1) return ws.close(1013, "Replay needed");
      ws.last = e.seq;
    }
    ws.send(encoded ?? JSON.stringify(e));
  }
  function broadcast(e) {
    // Serialize once for every live socket receiving the same event.
    const encoded = JSON.stringify(e);
    for (const ws of hub.clients) {
      if (ws.pending) {
        if (ws.pending.length >= 1024) ws.close(1013, "Replay needed");
        else ws.pending.push(e);
      } else deliver(ws, e, encoded);
    }
  }
  let again = false;
  async function flush() {
    if (publishing) {
      again = true;
      return;
    }
    publishing = true;
    try {
      const rows = await db.query("select * from outbox order by id limit 200");
      for (const row of rows) local(row);
      if (publish) await Promise.all(rows.map((row) => publish(row)));
      if (rows.length)
        await db.query("delete from outbox where id=any($1::int[])", [
          rows.map((r) => r.id),
        ]);
    } finally {
      publishing = false;
      if (again) {
        again = false;
        await flush();
      }
    }
  }
  async function tick(interval = 2700, generate = roll) {
    if (busy) return;
    busy = true;
    try {
      const e = await db.tx(async (q) => {
        const [m] = await q(
          "select * from matches where id='demo' and running and due<=clock_timestamp() for update skip locked",
        );
        if (!m) return;
        const s = !m.state || m.state.done ? start(m.state) : m.state;
        if (!s.legal && !s.started && s.innings === 1)
          await q("insert into cycles(id,match_id) values($1,'demo')", [
            s.cycleId,
          ]);
        const event = play(s, m.seq + 1, generate(s));
        await q(
          "insert into innings(cycle,number,snapshot) values($1,$2,$3) on conflict(cycle,number) do update set snapshot=excluded.snapshot",
          [s.cycleId, s.innings, s],
        );
        await q(
          "insert into balls(match_id,seq,cycle,innings,event) values('demo',$1,$2,$3,$4)",
          [event.seq, s.cycleId, s.innings, event],
        );
        const fallback =
          event.batter +
          " • " +
          (event.wicket
            ? event.dismissal
            : event.totalRuns + (event.totalRuns === 1 ? " run" : " runs")) +
          (event.kind === "normal" ? "" : " · " + event.kind);
        await q(
          "insert into commentary(match_id,seq,line) values('demo',$1,$2)",
          [event.seq, fallback],
        );
        if (s.result)
          await q("update cycles set result=$2 where id=$1", [
            s.cycleId,
            s.result,
          ]);
        await q(
          "update matches set seq=$1,state=$2,due=statement_timestamp()+$3*interval '1 millisecond' where id='demo'",
          [event.seq, s, interval],
        );
        await queue(q, {
          ...event,
          line: fallback,
          state: s,
          createdAt: Date.now(),
        });
        if (event.endOver || s.done) await settle(q, event);
        return event;
      });
      if (e) notify(e).catch((err) => console.error("Wicket alerts", err.code));
      if (e)
        await flush().catch((err) => console.warn("Outbox pending", err.code));
      return e;
    } finally {
      busy = false;
    }
  }
  function routes(app, protect) {
    app.get("/api/matches", async (req, res) =>
      res.json({ matches: [await match(db.query)] }),
    );
    app.get(base, async (req, res) => res.json(await match(db.query)));
    app.get(base + "/balls", async (req, res) => {
      const since = cursor.parse(req.query.since ?? 0);
      const limit =
        req.query.limit === undefined
          ? null
          : cursor.min(1).max(5000).parse(req.query.limit);
      const rows = await db.query(
        "select event,line,generated,reused from balls join commentary using(match_id,seq) where match_id='demo' and seq>$1 order by seq limit $2",
        [since, limit],
      );
      res.json({ balls: rows.map(({ event, ...c }) => ({ ...event, ...c })) });
    });
    app.post(base + "/simulate", protect, async (req, res) => {
      if (req.user.role !== "admin") fail(403, "Admin only");
      const action = z
        .enum(["start", "resume", "pause", "stop"])
        .parse(req.body?.action ?? "start");
      const running = ["start", "resume"].includes(action);
      await db.query("update matches set running=$1 where id='demo'", [
        running,
      ]);
      res.json({ running });
    });
  }
  async function replay(ws) {
    const high = (await match(db.query)).seq;
    if (ws.last > high) return ws.close(1008, "Invalid cursor");
    while (ws.last < high && ws.readyState === 1) {
      const page = await db.query(
        "select event,line,generated,reused from balls join commentary using(match_id,seq) where match_id='demo' and seq>$1 and seq<=$2 order by seq limit 300",
        [ws.last, high],
      );
      if (!page.length) return ws.close(1011);
      for (const { event, line, generated, reused } of page)
        deliver(ws, { ...event, line, generated, reused });
      while (ws.bufferedAmount > 500000 && ws.readyState === 1)
        await new Promise((r) => setTimeout(r, 20));
    }
    for (const e of ws.pending) deliver(ws, e);
    ws.pending = null;
  }
  function attach(server, simulate = true) {
    server.on("upgrade", (req, socket, head) => {
      const url = new URL(req.url, "http://localhost");
      const n = url.searchParams.get("since") ?? "0";
      if (
        url.pathname !== "/ws" ||
        url.searchParams.get("matchId") !== "demo" ||
        !/^\d+$/.test(n) ||
        !cursor.safeParse(n).success
      )
        return socket.destroy();
      hub.handleUpgrade(req, socket, head, (ws) => {
        ws.last = Number(n);
        ws.pending = [];
        ws.alive = true;
        ws.on("pong", () => (ws.alive = true));
        ws.on("error", () => ws.terminate());
        replay(ws).catch(() => ws.close(1011));
      });
    });
    jobs.push(
      setInterval(() => {
        for (const ws of hub.clients) {
          if (!ws.alive) ws.terminate();
          else {
            ws.alive = false;
            ws.ping();
          }
        }
      }, 25000),
    );
    const report = (e) => console.error("Live job failed", e.code);
    if (simulate)
      jobs.push(
        setInterval(
          () =>
            tick(
              Math.min(
                2500,
                Math.max(
                  500,
                  Number(process.env.SIMULATOR_INTERVAL_MS) || 2500,
                ),
              ),
            ).catch(report),
          180,
        ),
      );
    jobs.push(setInterval(() => flush().catch(report), 3000));
  }
  function stop() {
    jobs.forEach(clearInterval);
    for (const ws of hub.clients) ws.terminate();
    hub.close();
  }
  return {
    routes,
    attach,
    onDelivery,
    tick,
    flush,
    broadcast,
    stop,
    link,
    local,
  };
}
