import { neon, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

let sqlClient: ReturnType<typeof neon> | null = null;
let poolClient: Pool | null = null;
let dbClient: ReturnType<typeof drizzle<typeof schema>> | null = null;

function getConnection() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured. Add your Ekhaya Elevate Neon connection string.");
  }
  if (!sqlClient || !poolClient || !dbClient) {
    sqlClient = neon(connectionString);
    poolClient = new Pool({ connectionString, max: 5 });
    dbClient = drizzle(poolClient, { schema });
  }
  return { sql: sqlClient, db: dbClient };
}

/** Connections are created on first use; Pool-backed Drizzle supports the transactions used by auth and onboarding. */
export function getDb() {
  return getConnection().db;
}

/** Lightweight HTTP client for the read-only health check. */
export function getSql() {
  return getConnection().sql;
}
