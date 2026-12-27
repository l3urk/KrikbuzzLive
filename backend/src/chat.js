import { base, queue } from "./live.js";
import { fail } from "./auth.js";
import { z } from "zod";
export function abusive(text) {
  return /\b(f+u+c+k+\w*|sh[i1]t\w*|idiot[s]?|bitch\w*|asshole\w*|morons?|stupid|bastards?|loser[s]?|dumbass|trash human|kill (yourself|you)|kys|chutiya\w*|madarchod|bhenchod|randi|sala kutta)\b/i.test(
    text.normalize("NFKC").replace(/[\u200b-\u200f]/g, ""),
  );
}
export function chat(app, protect, db, hub, moderate) {
  app.get(base + "/chat", async (req, res) => {
    const messages = await db.query(
      "select c.id,u.name,c.body as text,c.created_at as at from chat c join users u on c.fan=u.id where match_id='demo' order by c.id desc limit 60",
    );
    res.json({ messages: messages.reverse() });
  });
  app.post(base + "/chat", protect, async (req, res) => {
    const text = z.string().trim().min(1).max(400).parse(req.body?.text);
    const { id, name } = req.user;
    await db.tx(async (q) => {
      await q("select id from users where id=$1 for update", [id]);
      await q(
        "delete from attempts where at<clock_timestamp()-interval '10 seconds'",
      );
      const [{ count }] = await q(
        "select count(*) from attempts where fan=$1",
        [id],
      );
      if (+count >= 5)
        fail(429, "Five messages per ten seconds. Try again shortly.");
      await q("insert into attempts(fan) values($1)", [id]);
    });
    if (abusive(text)) fail(422, "Keep chat respectful.");
    const allowed = await moderate(text);
    if (allowed === false) fail(422, "Keep chat respectful.");
    if (allowed !== true)
      fail(503, "Moderation temporarily unavailable. Try again soon.");
    const message = await db.tx(async (q) => {
      const [row] = await q(
        "insert into chat(fan,match_id,body) values($1,'demo',$2) returning id,created_at as at",
        [id, text],
      );
      const msg = { type: "chat", ...row, name, text };
      await queue(q, msg);
      return msg;
    });
    await hub.flush();
    res.status(201).json(message);
  });
}
