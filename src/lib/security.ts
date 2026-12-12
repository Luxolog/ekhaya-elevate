import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { authRateLimits } from "@/db/schema";

export function requestIp(request: Request) {
  return request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
}

export async function allowAttempt(key: string, limit: number, windowMs = 15 * 60 * 1000) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - windowMs);
  const keyHash = createHash("sha256").update(key).digest("hex");
  const rows = await getDb().insert(authRateLimits).values({
    keyHash, windowStartedAt: now, attempts: 1, updatedAt: now,
  }).onConflictDoUpdate({
    target: authRateLimits.keyHash,
    set: {
      attempts: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${cutoff} THEN 1 ELSE ${authRateLimits.attempts} + 1 END`,
      windowStartedAt: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${cutoff} THEN ${now} ELSE ${authRateLimits.windowStartedAt} END`,
      updatedAt: now,
    },
  }).returning({ attempts: authRateLimits.attempts });
  return (rows[0]?.attempts ?? limit + 1) <= limit;
}

export async function sameOrigin(request: Request & { nextUrl?: URL }) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const expectedHost = request.nextUrl?.host ?? new URL(request.url).host;
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}
