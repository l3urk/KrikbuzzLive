import { cachedLines } from "./reuse.js";
import { alerts } from "./alerts.js";
import { bridge } from "./bus.js";
import { assistant, summarize, moderate, worker } from "./ai.js";
import { chat } from "./chat.js";
import { predictions, settle } from "./predictions.js";
import { live } from "./live.js";
import { database } from "./db.js";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import pino from "pino";
import { settings } from "./config.js";
import { createApp } from "./app.js";
dotenv.config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
  quiet: true,
});
const config = settings.parse(process.env);
const log = pino({ level: config.LOG_LEVEL });
const db = database(process.env.DATABASE_URL);
await db.init();
config.JWT_SECRET = process.env.JWT_SECRET;
const hub = live(db, settle);
let closeBus;
if (process.env.REDIS_URL)
  bridge(process.env.REDIS_URL, hub)
    .then((stop) => {
      closeBus = stop;
    })
    .catch((e) => console.warn("Local fan-out only", e.code));
const server = createApp(config, db, (app, protect) => {
  hub.routes(app, protect);
  predictions(app, protect, db);
  chat(app, protect, db, hub, moderate);
  assistant(app, db);
  alerts(app, protect, db, hub);
}).listen(config.PORT, "0.0.0.0", () =>
  log.info({ port: config.PORT }, "API ready"),
);
hub.attach(server, process.env.SIMULATOR_ENABLED !== "false");
const recapTimer = process.env.GEMINI_API_KEY
  ? setInterval(
      () =>
        summarize(db, hub).catch((err) => console.warn("Summary", err.code)),
      22000,
    )
  : null;
const reuse = cachedLines(db, hub);
const reuseTimer = setInterval(
  () => reuse().catch((e) => console.warn("Commentary cache", e.code)),
  5000,
);
const work = worker(db, hub);
const timer = process.env.GEMINI_API_KEY
  ? setInterval(
      () => work().catch((e) => console.error("AI job", e.code)),
      16000,
    )
  : null;
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    log.info({ signal }, "Draining HTTP connections");
    clearInterval(timer);
    clearInterval(reuseTimer);
    clearInterval(recapTimer);
    closeBus?.();
    hub.stop();
    db.close();
    server.close(() => log.info("HTTP server stopped"));
    setTimeout(() => server.closeAllConnections(), 5000).unref();
  });
