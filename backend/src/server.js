import {predictions,settle} from "./predictions.js"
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
const hub = live(db,settle);
const server = createApp(config, db, (app,protect)=>{hub.routes(app,protect);predictions(app,protect,db)}).listen(
  config.PORT,
  "0.0.0.0",
  () => log.info({ port: config.PORT }, "API ready"),
);
hub.attach(server, process.env.SIMULATOR_ENABLED !== "false");
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    log.info({ signal }, "Draining HTTP connections");
    hub.stop();
    db.close();
    server.close(() => log.info("HTTP server stopped"));
    setTimeout(() => server.closeAllConnections(), 5000).unref();
  });
