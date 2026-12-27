import { Client } from "pg";
import { createClient } from "redis";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";
const file = new URL("../../.env", import.meta.url);
if (existsSync(file)) loadEnvFile(file);
if (!process.env.DATABASE_URL || !process.env.REDIS_URL)
  throw Error("Set DATABASE_URL and REDIS_URL first");
const db = new Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 4000,
});
const cache = createClient({
  url: process.env.REDIS_URL,
  socket: { connectTimeout: 4000, reconnectStrategy: false },
});
cache.on("error", () => {
  process.exitCode = 1;
});
try {
  await db.connect();
  if ((await db.query("SELECT 1 AS ok")).rows[0].ok !== 1) throw Error();
  console.log("PostgreSQL OK");
  await cache.connect();
  if ((await cache.ping()) !== "PONG") throw Error();
  console.log("Redis OK");
} catch {
  console.error("Service check failed. Check URLs and service availability.");
  process.exitCode = 1;
} finally {
  if (cache.isOpen) cache.destroy();
  await db.end();
}
