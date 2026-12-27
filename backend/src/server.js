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
const server = createApp(config).listen(config.PORT, "0.0.0.0", () =>
  log.info({ port: config.PORT }, "API ready"),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    log.info({ signal }, "Draining HTTP connections");
    server.close(() => log.info("HTTP server stopped"));
    setTimeout(() => server.closeAllConnections(), 5000).unref();
  });
