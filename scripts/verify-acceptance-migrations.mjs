import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const connectionString = process.env.ELEVATE_TEST_DATABASE_URL;
if (!connectionString) {
  console.error("ELEVATE_TEST_DATABASE_URL is required.");
  process.exit(2);
}

const journal = JSON.parse(await readFile("drizzle/meta/_journal.json", "utf8"));
const sql = neon(connectionString);
const rows = await sql`SELECT hash, created_at::text AS created_at FROM drizzle.__drizzle_migrations ORDER BY created_at`;
const byTimestamp = new Map(rows.map((row) => [String(row.created_at), String(row.hash)]));
const failures = [];

for (const entry of journal.entries) {
  const file = await readFile(`drizzle/${entry.tag}.sql`);
  const expectedHash = createHash("sha256").update(file).digest("hex");
  const actualHash = byTimestamp.get(String(entry.when));
  const state = actualHash === expectedHash ? "PASS" : actualHash ? "HASH_MISMATCH" : "MISSING";
  console.log(`${state} ${entry.tag} timestamp=${entry.when} expected=${expectedHash} actual=${actualHash ?? "missing"}`);
  if (state !== "PASS") failures.push({ tag: entry.tag, timestamp: entry.when, state });
}

const journalTimes = journal.entries.map((entry) => Number(entry.when));
if (journalTimes.some((value, index) => index > 0 && value <= journalTimes[index - 1])) {
  failures.push({ state: "JOURNAL_ORDER_INVALID" });
}
if (rows.length !== journal.entries.length) {
  failures.push({ state: "LEDGER_COUNT_MISMATCH", expected: journal.entries.length, actual: rows.length });
}
if (failures.length) {
  console.error("Migration ledger verification failed:", JSON.stringify(failures));
  process.exit(1);
}
console.log("Migration ledger matches every journal entry and SQL file hash.");
