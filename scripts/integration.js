import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import pg from "pg";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const url = new URL(process.env.DATABASE_URL);
if (
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  !["localhost", "127.0.0.1"].includes(new URL(process.env.REDIS_URL).hostname)
)
  throw Error("Integration tests require local PostgreSQL and Redis.");
const c = new pg.Client({ connectionString: url.href });
await c.connect();
const schemas = [
  "db",
  "auth",
  "live",
  "contracts",
  "chat",
  "bonus",
  "reuse",
  "redis",
].map((file) => ({ file, name: "check_" + randomBytes(8).toString("hex") }));
try {
  for (const { file, name } of schemas) {
    await c.query("create schema " + name);
    const test = spawnSync(
      process.execPath,
      ["--test", "backend/tests/" + file + ".test.js"],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          TEST_DB: name,
          JWT_SECRET: randomBytes(32).toString("hex"),
        },
      },
    );
    if (test.status !== 0) process.exitCode = 1;
  }
} finally {
  for (const { name } of schemas)
    await c.query("drop schema if exists " + name + " cascade");
  await c.end();
}
