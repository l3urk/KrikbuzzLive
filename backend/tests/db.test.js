import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "../src/db.js";
test(
  "Repeatable initialization, rollback and unique accounts",
  { skip: !process.env.TEST_DB },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    t.after(() => db.close());
    await db.init();
    await db.init();
    assert.equal((await db.query("select * from matches")).length, 1);
    await assert.rejects(
      db.tx(async (q) => {
        await q(
          "insert into users(email,name,hash) values('test','a','b'),('test','b','c')",
        );
      }),
      { code: "23505" },
    );
    assert.equal(
      (await db.query("select * from users where email='test'")).length,
      0,
    );
  },
);
