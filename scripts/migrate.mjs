// Applies db/migrations/*.sql in filename order, once each, inside a transaction.
// Safe to run on every container start; an advisory lock serialises concurrent runs.
import postgres from "postgres";
import { lookup } from "node:dns/promises";
import { connect } from "node:net";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

// Exit instead of hanging: when the db host doesn't resolve, the postgres client throws
// outside our try/catch (Bun errors without .stack) and Bun spins at 100% CPU.
const fail = (error) => {
  console.error("migration failed:", error);
  process.exit(1);
};
process.on("uncaughtException", fail);
process.on("unhandledRejection", fail);

// After a host reboot Docker starts this container without waiting for the db (depends_on
// is ignored), so wait until its host resolves and the port accepts connections.
async function waitForDatabase(timeoutMs = 120_000) {
  const { hostname, port } = new URL(url);
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      await lookup(hostname);
      await new Promise((resolve, reject) => {
        const socket = connect(Number(port) || 5432, hostname, () => {
          socket.end();
          resolve();
        });
        socket.setTimeout(3000, () => socket.destroy(new Error("connect timeout")));
        socket.on("error", reject);
      });
      return;
    } catch (error) {
      if (Date.now() > deadline) throw new Error(`database ${hostname}:${port} not reachable: ${error.message}`);
      console.log(`waiting for database (${error.code ?? error.message})`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

await waitForDatabase();

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../db/migrations");
const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
  await sql`SELECT pg_advisory_lock(727274)`;
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  const applied = new Set((await sql`SELECT name FROM schema_migrations`).map((r) => r.name));

  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    const body = await readFile(path.join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`INSERT INTO schema_migrations (name) VALUES (${file})`;
    });
    console.log(`migrated ${file}`);
  }
  console.log("database is up to date");
} catch (error) {
  console.error("migration failed:", error);
  process.exitCode = 1;
} finally {
  await sql`SELECT pg_advisory_unlock(727274)`.catch(() => {});
  await sql.end();
}
