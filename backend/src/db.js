import pg from "pg";
import { readFileSync } from "node:fs";
export function database(url) {
  const pool = new pg.Pool({
    connectionString: url,
    max: 8,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 20000,
    options: "-c search_path=cricket,public",
  });
  pool.on("error", (err) => console.error("DB pool", err.code));
  const query = async (sql, args) => (await pool.query(sql, args)).rows;
  async function tx(fn) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(
        async (sql, args) => (await client.query(sql, args)).rows,
      );
      await client.query("COMMIT");
      return result;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  async function init() {
    await tx(async (q) => {
      await q("select pg_advisory_xact_lock(16200)");
      await q(
        readFileSync(new URL("./database/001.sql", import.meta.url), "utf8"),
      );
    });
  }
  return { query, tx, init, close: () => pool.end() };
}
