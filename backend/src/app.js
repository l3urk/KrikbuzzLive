import express from "express";
import cors from "cors";
import helmet from "helmet";
export function createApp(config) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet(), cors({ origin: new URL(config.FRONTEND_URL).origin }));
  app.get("/api/health", (_req, res) =>
    res.set("Cache-Control", "no-store").json({ status: "ok" }),
  );
  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  return app;
}
