import { test } from "node:test";
import assert from "node:assert/strict";
import { cachedLines, anonymize, outcome } from "../src/reuse.js";
import { database } from "../src/db.js";
import { live } from "../src/live.js";
const e = {
  batter: "Raj Kale",
  bowler: "Jay Gill",
  kind: "normal",
  runs: 1,
  totalRuns: 1,
  extras: 0,
  wicket: false,
  isLegal: true,
  dismissal: null,
};
test("Reuse only matching delivery facts and both player names", () => {
  assert.equal(
    anonymize(e, "Jay Gill bowls to Raj Kale for 1 run."),
    "{BOWL} bowls to {BAT} for one run.",
  );
  assert.equal(anonymize(e, "Jay Gill bowls to Raj Kale for 4 runs."), null);
  assert.equal(
    anonymize(e, "Jay Gill bowls to Raj Kale for another single."),
    null,
  );
  assert.notEqual(outcome(e), outcome({ ...e, kind: "wide", isLegal: false }));
});
test(
  "Cache grounds new lines in the current pair, leaving novel outcomes pending",
  { skip: !process.env.TEST_DB },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    await db.init();
    const hub = live(db);
    t.after(async () => {
      hub.stop();
      await db.close();
    });
    const first = await hub.tick(0, () => ({ runs: 1 }));
    const second = await hub.tick(0, () => ({ runs: 1 }));
    await hub.tick(0, () => ({ runs: 4 }));
    await db.query("update commentary set generated=true,line=$1 where seq=1", [
      first.bowler + " bowls to " + first.batter + " for one run.",
    ]);
    await cachedLines(db, hub)();
    const rows = await db.query("select * from commentary order by seq");
    assert.equal(
      rows[1].line,
      second.bowler + " bowls to " + second.batter + " for one run.",
    );
    assert.equal(rows[1].reused, true);
    assert.equal(rows[2].generated, false);
  },
);

test("reject commentary with unsupported shots, incorrect runs and wickets", () => {
  assert.equal(
    anonymize(
      e,
      "Jay Gill bowls to Raj Kale for a beautifully timed cover drive and one run.",
    ),
    null,
  );
  assert.equal(
    anonymize(e, "Jay Gill bowls to Raj Kale for a single and six."),
    null,
  );
  assert.equal(
    anonymize(e, "Jay Gill dismisses Raj Kale for one run, caught."),
    null,
  );
  assert.equal(anonymize(e, "Raj Kale takes a single."), null);
});
