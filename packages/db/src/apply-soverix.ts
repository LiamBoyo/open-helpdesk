/**
 * Applies packages/db/soverix/*.sql in name order — the fork's own tables.
 * Runs after the upstream migrations and before the RLS step, which then covers
 * the new tables too. Every file is idempotent, so there is no journal to keep.
 */
import { readdirSync, readFileSync } from "node:fs";
import postgres from "postgres";

const connectionString =
  process.env.DATABASE_URL ?? "postgres://openhelpdesk:openhelpdesk@localhost:5439/openhelpdesk";

const folder = new URL("../soverix/", import.meta.url);
const files = readdirSync(folder)
  .filter((name) => name.endsWith(".sql"))
  .sort();
const sql = postgres(connectionString, { max: 1, prepare: false, onnotice: () => {} });

try {
  for (const file of files) {
    const ddl = readFileSync(new URL(file, folder), "utf8");
    await sql.begin((tx) => tx.unsafe(ddl));
    console.log(`Soverix: ${file} applied.`);
  }
} finally {
  await sql.end();
}
