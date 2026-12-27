import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { vapidBytes } from "../../frontend/src/push.js";

test("VAPID public key becomes a portable 65-byte PushManager key", () => {
  const key = Buffer.alloc(65, 63);
  key[0] = 4;
  assert.deepEqual(Buffer.from(vapidBytes(key.toString("base64url"))), key);
  assert.throws(() => vapidBytes("not-a-key"));
});

test("service worker caches offline navigation, bypasses API and displays a wicket notification", async () => {
  const handlers = new Map(),
    deleted = [],
    notifications = [];
  const context = {
    Response,
    URL,
    location: { origin: "https://demo.example" },
    self: {
      addEventListener: (name, handler) => handlers.set(name, handler),
      clients: { claim: () => Promise.resolve(), openWindow() {} },
      registration: {
        showNotification: async (title, options) =>
          notifications.push({ title, options }),
      },
    },
    caches: {
      keys: async () => [
        "krikbuzz-shell-4",
        "krikbuzz-shell-5",
        "different-app",
      ],
      delete: async (key) => deleted.push(key),
      open: async () => ({
        match: async (path) =>
          path === "/" ? new Response("offline shell") : undefined,
      }),
    },
    fetch: async () => {
      throw Error("offline");
    },
  };
  runInNewContext(
    readFileSync(
      new URL("../../frontend/public/sw.js", import.meta.url),
      "utf8",
    ),
    context,
  );
  let pending;
  handlers.get("activate")({
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  assert.deepEqual(deleted, ["krikbuzz-shell-4"]);
  handlers.get("fetch")({
    request: {
      url: "https://demo.example/scorecard",
      mode: "navigate",
      method: "GET",
    },
    respondWith: (p) => {
      pending = p;
    },
  });
  assert.equal(await (await pending).text(), "offline shell");
  handlers.get("fetch")({
    request: { url: "https://demo.example/api/health", method: "GET" },
    respondWith: () => {
      throw Error("API cannot be cached");
    },
  });
  handlers.get("push")({
    data: {
      json: () => ({ title: "Wicket!", body: "Batter dismissed", seq: 42 }),
    },
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  assert.equal(notifications[0].title, "Wicket!");
  assert.equal(notifications[0].options.tag, "wicket-42");
  handlers.get("push")({
    data: { json: () => ({ seq: "fake" }) },
    waitUntil: () => {
      throw Error("invalid payload");
    },
  });
});
