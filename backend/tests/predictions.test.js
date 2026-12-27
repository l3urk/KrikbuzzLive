import { test } from "node:test";
import assert from "node:assert/strict";
import { points, next } from "../src/predictions.js";
test("correct, adjacent and distant buckets", () => {
  assert.deepEqual(
    [5, 6, 10, 11].map((n) => points("0-5", n)),
    [10, 3, 3, 0],
  );
  assert.deepEqual(
    [5, 6, 10, 11].map((n) => points("11+", n)),
    [0, 3, 3, 10],
  );
});
test("wide locks over without advancing legal count", () => {
  assert.equal(next({ legal: 0, started: true, innings: 1 }).over, 2);
  assert.equal(next({ legal: 6, started: false, innings: 1 }).over, 2);
});
