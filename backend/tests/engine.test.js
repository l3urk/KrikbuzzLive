import { test } from "node:test";
import assert from "node:assert/strict";
import { play, start, roll } from "../src/engine.js";
test("extras, free hit, wickets and over boundary", () => {
  const s = start();
  play(s, 1, { kind: "wide", extra: 1 });
  play(s, 2, { kind: "no-ball", extra: 1, runs: 4 });
  assert.throws(() => play(s, 3, { dismissal: "caught" }));
  play(s, 3, { kind: "bye", extra: 1 });
  play(s, 4, { kind: "leg-bye", extra: 2 });
  play(s, 5, { dismissal: "run out" });
  for (let i = 6; i <= 8; i++) play(s, i, { runs: 1 });
  assert.deepEqual(
    [s.score, s.overs, s.wickets, s.rate, s.bowlers[0].wickets],
    [12, "1.0", 1, 12, 0],
  );
});
test("loop with early chase and reset", () => {
  let s = start();
  for (let i = 1; i <= 10; i++) play(s, i, { dismissal: "bowled" });
  assert.ok(s.done);
  s = start(s);
  play(s, 11, { kind: "wide", extra: 1 });
  assert.ok(s.result);
  assert.notEqual(start(s).cycleId, s.cycleId);
});
test("full innings and deterministic outcomes", () => {
  const s = start();
  for (let i = 1; i <= 120; i++)
    play(
      s,
      i,
      roll(s, () => 0.5),
    );
  assert.equal(s.overs, "20.0");
  assert.equal(s.score, 120);
  assert.ok(s.done);
});
