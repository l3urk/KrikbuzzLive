import { base, match, queue } from "./live.js";
import { z } from "zod";
import { fail } from "./auth.js";
const buckets = ["0-5", "6-10", "11+"];
export function points(bucket, runs) {
  const gap = Math.abs(
    buckets.indexOf(bucket) - (runs <= 5 ? 0 : runs <= 10 ? 1 : 2),
  );
  return [10, 3, 0][gap];
}
export async function board(q, cycle) {
  return q(
    `select u.name,u.id as "userId",sum(p.points)::int as points,count(*) filter(where p.points=10)::int as correct,count(*)::int as predictions from predictions p join users u on u.id=p.fan where cycle=$1 and points is not null group by u.id order by points desc,correct desc,min(p.created_at),u.id limit 100`,
    [cycle],
  );
}
export async function settle(q, e) {
  if (!e.endOver) return;
  const args = [e.cycleId, e.innings, e.over];
  // Score the whole over in one SQL statement while the match row is locked.
  // This keeps settlement from growing into one database round trip per fan.
  const actual = e.overRuns <= 5 ? 0 : e.overRuns <= 10 ? 1 : 2;
  await q(
    `update predictions set points=case abs((case bucket when '0-5' then 0 when '6-10' then 1 else 2 end)-$4::int)
      when 0 then 10 when 1 then 3 else 0 end
      where cycle=$1 and innings=$2 and over_no=$3 and points is null`,
    [...args, actual],
  );
  await queue(q, {
    type: "leaderboard_update",
    leaderboard: await board(q, e.cycleId),
    cycleId: e.cycleId,
  });
}
export function next(s) {
  if (!s || s.result) return null;
  if (s.done) return { innings: 2, over: 1 };
  const over = Math.floor(s.legal / 6) + (s.started ? 2 : 1);
  return over <= 20
    ? { innings: s.innings, over }
    : s.innings === 1
      ? { innings: 2, over: 1 }
      : null;
}
export function predictions(app, protect, db) {
  app.get(base + "/leaderboard", async (req, res) =>
    res.json({
      leaderboard: await board(
        db.query,
        (await match(db.query)).state?.cycleId,
      ),
    }),
  );
  app.post(base + "/predictions", protect, async (req, res) => {
    const p = z
      .object({
        innings: z.number().int().min(1).max(2),
        over: z.number().int().min(1).max(20),
        bucket: z.enum(buckets),
        cycleId: z.string().optional(),
      })
      .parse(req.body);
    await db.tx(async (q) => {
      const s = (await match(q, true)).state,
        n = next(s);
      if (
        !n ||
        n.innings !== p.innings ||
        p.over !== n.over ||
        (p.cycleId && p.cycleId !== s.cycleId)
      )
        fail(409, "This over is locked");
      const rows = await q(
        "insert into predictions(fan,cycle,innings,over_no,bucket) values($1,$2,$3,$4,$5) on conflict do nothing returning bucket",
        [req.user.id, s.cycleId, p.innings, p.over, p.bucket],
      );
      if (!rows.length) fail(409, "Prediction already placed");
    });
    res.status(201).json({ accepted: true, ...p });
  });
}
