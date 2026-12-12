import { NextResponse } from "next/server";
import { getSql } from "@/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sql = getSql();
    const result = await sql`select current_database() as database, current_timestamp as checked_at`;
    const rows = result as unknown as Array<{ database: string; checked_at: Date }>;
    return NextResponse.json({ ok: true, service: "ekhaya-elevate", database: rows[0]?.database, checkedAt: rows[0]?.checked_at });
  } catch (error) {
    console.error("Database health check failed", error);
    return NextResponse.json({ ok: false, service: "ekhaya-elevate", error: "Database connection unavailable" }, { status: 503 });
  }
}
