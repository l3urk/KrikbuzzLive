import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "../src/db.js";
import { chat } from "../src/chat.js";
import { createApp } from "../src/app.js";
import { base } from "../src/live.js";
import request from "supertest";
test(
  "moderation fail closed, no rejected chat saved, sixth request throttled",
  { skip: !process.env.TEST_DB },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    await db.init();
    t.after(() => db.close());
    const api = request(
      createApp(
        {
          JWT_SECRET: process.env.JWT_SECRET,
          FRONTEND_URL: "http://localhost",
        },
        db,
        (app, p) =>
          chat(
            app,
            p,
            db,
            { flush: async () => {} },
            async (text) => ({ abuse: false, hello: true })[text],
          ),
      ),
    );
    const {
      body: { token },
    } = await api
      .post("/api/auth/signup")
      .send({
        email: "chat@example.org",
        password: "localpassword",
        name: "Raj",
      });
    const send = (text) =>
      api
        .post(base + "/chat")
        .set("Authorization", "Bearer " + token)
        .send({ text });
    for (const [text, code] of [
      ["idiot", 422],
      ["abuse", 422],
      ["timeout", 503],
      ["hello", 201],
      ["hello", 201],
      ["hello", 429],
    ])
      await send(text).expect(code);
    assert.equal((await api.get(base + "/chat")).body.messages.length, 2);
  },
);
