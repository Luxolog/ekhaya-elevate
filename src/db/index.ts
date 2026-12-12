import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let sqlClient: ReturnType<typeof neon> | null = null;
let dbClient: ReturnType<typeof drizzle> | null = null;

function getConnection() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured. Add your Ekhaya Elevate Neon connection string.");
  }
  if (!sqlClient || !dbClient) {
    sqlClient = neon(connectionString);
    dbClient = drizzle(sqlClient, { schema });
  }
  return { sql: sqlClient, db: dbClient };
}

/** Database connections are created on first use so Next.js can build without production secrets. */
export function getDb() {
  return getConnection().db;
}

export function getSql() {
  return getConnection().sql;
}
