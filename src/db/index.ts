import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

let poolClient: Pool | null = null;
let dbClient: ReturnType<typeof drizzle<typeof schema>> | null = null;

function getConnection() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured. Add your Ekhaya Elevate Neon connection string.");
  }
  if (!poolClient || !dbClient) {
    poolClient = new Pool({
      connectionString,
      max: 5,
      ssl: connectionString.includes("localhost") || connectionString.includes("127.0.0.1")
        ? false
        : { rejectUnauthorized: false },
    });
    dbClient = drizzle(poolClient, { schema });
  }
  return { db: dbClient, pool: poolClient };
}

/** TCP-backed Pool works with Neon PostgreSQL and standard PostgreSQL CI service containers. */
export function getDb() {
  return getConnection().db;
}

/** Lightweight database probe for the health endpoint. */
export async function getSql() {
  const { pool } = getConnection();
  const result = await pool.query("select current_database() as database, current_timestamp as checked_at");
  return result.rows;
}
