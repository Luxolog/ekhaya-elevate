import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { trackingEvents, trackingSites } from "@/db/schema";
import { allowAttempt } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const eventSchema = z.object({
  visitorId: z.string().min(12).max(100),
  sessionId: z.string().min(12).max(100),
  pageUrl: z.string().url().max(2048),
  pageTitle: z.string().max(250).optional().default(""),
  referrerUrl: z.string().url().max(2048).optional().or(z.literal("")),
  utmSource: z.string().max(120).optional().default(""),
  utmMedium: z.string().max(120).optional().default(""),
  utmCampaign: z.string().max(120).optional().default(""),
  deviceType: z.enum(["mobile", "tablet", "desktop"]),
  browserFamily: z.string().max(40).optional().default("Other"),
  consent: z.literal(true),
});

function originMatches(origin: string, domain: string) {
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return host === domain.toLowerCase().replace(/^www\./, "");
  } catch {
    return false;
  }
}

function cors(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

async function findSite(key: string) {
  const rows = await getDb().select({
    id: trackingSites.id, domain: trackingSites.domain, status: trackingSites.status,\n    verified: sql<boolean>`EXISTS (SELECT 1 FROM tracking_site_verifications v WHERE v.site_id = ${trackingSites.id} AND v.verified_at IS NOT NULL)`,
  }).from(trackingSites).where(eq(trackingSites.publicKey, key)).limit(1);
  return rows[0] ?? null;
}

export async function OPTIONS(request: NextRequest, context: { params: Promise<{ trackingKey: string }> }) {
  const { trackingKey } = await context.params;
  const origin = request.headers.get("origin") || "";
  const site = await findSite(trackingKey);
  if (!site || site.status !== "active" || !site.verified || !originMatches(origin, site.domain)) {
    return new NextResponse(null, { status: 403 });
  }
  return new NextResponse(null, { status: 204, headers: cors(origin) });
}

export async function POST(request: NextRequest, context: { params: Promise<{ trackingKey: string }> }) {
  const { trackingKey } = await context.params;
  const origin = request.headers.get("origin") || "";
  const site = await findSite(trackingKey);
  if (!site || site.status !== "active" || !site.verified || !originMatches(origin, site.domain)) {
    return NextResponse.json({ error: "Tracking site not authorised." }, { status: 403 });
  }

  if (!(await allowAttempt(`tracking:${site.id}:${origin}`, 1200, 60_000))) {
    return NextResponse.json({ error: "Tracking rate limit reached." }, { status: 429, headers: cors(origin) });
  }

  const raw = await request.text();
  if (raw.length > 8000) return NextResponse.json({ error: "Event payload is too large." }, { status: 413, headers: cors(origin) });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid event payload." }, { status: 400, headers: cors(origin) }); }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid analytics event." }, { status: 400, headers: cors(origin) });

  const value = parsed.data;
  const page = new URL(value.pageUrl);
  if (page.origin !== origin || page.hostname.toLowerCase().replace(/^www\./, "") !== site.domain.toLowerCase().replace(/^www\./, "")) {
    return NextResponse.json({ error: "Page origin does not match the registered tracking site." }, { status: 403, headers: cors(origin) });
  }

  let referrerHost: string | null = null;
  if (value.referrerUrl) {
    try {
      const referrer = new URL(value.referrerUrl);
      if (referrer.hostname !== page.hostname) referrerHost = referrer.hostname.slice(0, 253);
    } catch { /* Ignore malformed referrers. */ }
  }

  const hash = (input: string) => createHash("sha256").update(`${site.id}:${input}`).digest("hex");
  await getDb().insert(trackingEvents).values({
    siteId: site.id,
    eventType: "page_view",
    pageUrl: page.origin + page.pathname,
    pagePath: page.pathname.slice(0, 2048),
    pageTitle: value.pageTitle || null,
    referrerHost,
    utmSource: value.utmSource || null,
    utmMedium: value.utmMedium || null,
    utmCampaign: value.utmCampaign || null,
    visitorHash: hash(value.visitorId),
    sessionHash: hash(value.sessionId),
    deviceType: value.deviceType,
    browserFamily: value.browserFamily || null,
  });

  return NextResponse.json({ accepted: true }, { status: 202, headers: cors(origin) });
}
