import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "../src/db.js";
import request from "supertest";
import { createApp } from "../src/app.js";
test(
  "Signup cannot elevate role, bearer auth, duplicate and login",
  { skip: !process.env.TEST_DB },
  async (t) => {
    const db = database(process.env.DATABASE_URL);
    t.after(() => db.close());
    await db.init();
    const api = request(
      createApp(
        {
          FRONTEND_URL: "http://localhost",
          JWT_SECRET: process.env.JWT_SECRET,
        },
        db,
        (app, protect) =>
          app.get("/protected", protect, (req, res) => res.json(req.user)),
      ),
    );
    const body = {
      name: "Maya",
      email: "maya@example.org",
      password: "long pass",
      role: "admin",
    };
    const {
      body: { user, token },
    } = await api.post("/api/auth/signup").send(body).expect(201);
    assert.equal(user.role, "fan");
    assert.ok(!user.hash);
    await api.post("/api/auth/signup").send(body).expect(409);
    await api.post("/api/auth/login").send(body).expect(200);
    await api
      .post("/api/auth/login")
      .send({ ...body, password: "wrongpass" })
      .expect(401);
    await api.get("/protected").expect(401);
    await api
      .get("/protected")
      .set("Authorization", "Bearer " + token)
      .expect(200);
  },
);
