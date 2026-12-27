import * as webpush from "web-push";
import { z } from "zod";
import { base, match } from "./live.js";
import { fail } from "./auth.js";
import { rateLimit } from "express-rate-limit";
export function supported(endpoint) {
  try {
    const u = new URL(endpoint);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      [
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
        "push.services.mozilla.com",
      ].includes(u.hostname)
    );
  } catch {
    return false;
  }
}
export function alerts(app, protect, db, hub) {
  const {
    VAPID_PUBLIC_KEY: key,
    VAPID_PRIVATE_KEY: secret,
    VAPID_SUBJECT: subject,
  } = process.env;
  if (!key || !secret || !subject) return;
  webpush.setVapidDetails(subject, key, secret);
  app.get(base + "/alerts", (req, res) => res.json({ key }));
  app.post(
    base + "/alerts",
    protect,
    rateLimit({ limit: 12, windowMs: 60000 }),
    async (req, res) => {
      const sub = z
        .object({
          endpoint: z.string().max(2048).refine(supported),
          keys: z.object({
            p256dh: z.string().regex(/^[\w-]{87}$/),
            auth: z.string().regex(/^[\w-]{22}$/),
          }),
        })
        .parse(req.body);
      const state = (await match(db.query)).state;
      if (!state) fail(409, "No live innings");
      await db.query(
        "insert into alerts(endpoint,subscription,fan,cycle) values($1,$2,$3,$4) on conflict(endpoint) do update set fan=excluded.fan,cycle=excluded.cycle, subscription=excluded.subscription",
        [sub.endpoint, sub, req.user.id, state.cycleId],
      );
      res.json({ cycle: state.cycleId });
    },
  );
  app.delete(base + "/alerts", protect, async (req, res) => {
    await db.query("delete from alerts where endpoint=$1 and fan=$2", [
      req.body?.endpoint,
      req.user.id,
    ]);
    res.sendStatus(204);
  });
  hub.onDelivery(async (e) => {
    if (e.wicket) {
      const rows = await db.query(
        "select subscription from alerts where cycle=$1",
        [e.cycleId],
      );
      for (const { subscription } of rows) {
        webpush
          .sendNotification(
            subscription,
            JSON.stringify({
              title: "Wicket! " + e.team + " " + e.score + "/" + e.wickets,
              body:
                e.batter + " · " + e.dismissal + " after " + e.overs + " overs",
              seq: e.seq,
            }),
            { TTL: 30, timeout: 6000 },
          )
          .catch(async (err) => {
            if ([404, 410].includes(err.statusCode))
              await db
                .query("delete from alerts where endpoint=$1", [
                  subscription.endpoint,
                ])
                .catch(() => {});
          });
      }
    }
    if (e.done && e.innings === 2)
      await db.query("delete from alerts where cycle=$1", [e.cycleId]);
  });
}
