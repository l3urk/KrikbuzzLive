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

test("backend only redirects the old bookmark and never serves UI files", async () => {
  const web = "https://krikbuzz-live-ten-kappa.vercel.app";
  const server = request(createApp({ ...config, FRONTEND_URL: web }));
  const r = await server
    .get("/")
    .expect(302)
    .expect("Location", web + "/");
  assert.equal(r.text, "");
  for (const route of [
    "/index.html",
    "/assets/old.js",
    "/sw.js",
    "/manifest.webmanifest",
    "/icon.svg",
    "/api/unknown",
  ])
    await server
      .get(route)
      .expect("Content-Type", /json/)
      .expect(404, { error: "Not found" });
  await server
    .options("/api/matches/demo/predictions")
    .set("Origin", web)
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "authorization,content-type")
    .expect(204)
    .expect("Access-Control-Allow-Origin", web)
    .expect("Access-Control-Allow-Headers", "authorization,content-type");
});
