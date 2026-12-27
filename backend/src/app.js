import { auth } from "./auth.js";
import { ZodError } from "zod";
import express from "express";
import cors from "cors";
import helmet from "helmet";
export function createApp(config, db, register) {
  const app = express();
  app.disable("x-powered-by");
  const frontend = new URL(config.FRONTEND_URL).origin;
  app.use(helmet(), cors({ origin: frontend }));
  // Keep the original demo bookmark useful without serving any UI from Express.
  app.get("/", (_req, res) => {
    res
      .status(302)
      .set({ Location: frontend + "/", "Cache-Control": "no-store" })
      .end();
  });
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.get("/api/health", (_req, res) =>
    res.set("Cache-Control", "no-store").json({ status: "ok" }),
  );
  app.set("trust proxy", process.env.RENDER ? 1 : false);
  app.use(express.json({ limit: "16kb" }));
  if (db) {
    const protect = auth(app, db, config.JWT_SECRET);
    register?.(app, protect);
  }
  app.use((e, req, res, _next) => {
    if (res.headersSent) return _next(e);
    const code =
      e instanceof ZodError
        ? 400
        : e.status >= 400 && (e.status < 500 || e.status === 503)
          ? e.status
          : 500;
    if (code === 500) console.error("request failed", e.code);
    res.status(code).json({
      error:
        code === 500
          ? "Service unavailable"
          : code === 400
            ? "Invalid request"
            : e.message,
    });
  });
  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  return app;
}
