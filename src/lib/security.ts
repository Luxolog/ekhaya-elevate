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
  if (!origin) return false;
  try {
    const requestUrl = request.nextUrl ?? new URL(request.url);
    // Behind a reverse proxy, request.url may contain an internal host while
    // the browser Origin uses the public host. Trust only the proxy-provided
    // forwarded host/protocol (or the direct Host header), never an arbitrary
    // Origin value.
    const host = request.headers.get("x-forwarded-host")
      || request.headers.get("host")
      || requestUrl.host;
    const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim()
      || requestUrl.protocol.replace(":", "");
    const expectedOrigin = `${protocol}://${host}`;
    return new URL(origin).origin === new URL(expectedOrigin).origin;
  } catch {
    return false;
  }
}
