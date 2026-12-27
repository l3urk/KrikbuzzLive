import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { settings } from "../src/config.js";
const config = settings.parse({});
const api = request(createApp(config));
test("anonymous health contract is exact and uncached", async () => {
  await api
    .get("/api/health")
    .expect(200, { status: "ok" })
    .expect("Cache-Control", "no-store")
    .expect("Content-Type", /json/);
});
test("only the configured browser origin can read responses", async () => {
  for (const origin of [config.FRONTEND_URL, "https://example.org"]) {
    const res = await api.get("/api/health").set("Origin", origin);
    assert.equal(
      res.headers["access-control-allow-origin"],
      config.FRONTEND_URL,
    );
    assert.equal(res.headers["x-powered-by"], undefined);
  }
});
test("unknown routes never report success", async () =>
  api.get("/api/missing").expect(404, { error: "Not found" }));
test("invalid ports and origins fail configuration", () => {
  for (const env of [
    { PORT: 0 },
    { PORT: 65536 },
    { FRONTEND_URL: "file:///tmp" },
  ])
    assert.equal(settings.safeParse(env).success, false);
});
