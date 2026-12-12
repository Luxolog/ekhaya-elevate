import { randomBytes, createHash } from "node:crypto";
import { isIP } from "node:net";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { businessMemberships, trackingEvents, trackingSites, trackingSiteVerifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const domainSchema = z.string().trim().min(4).max(253).refine((value) => {
  try {
    const input = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    const parsed = new URL(input);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username && !parsed.password && !parsed.port &&
      parsed.pathname === "/" && !parsed.search && !parsed.hash &&
      parsed.hostname.includes(".") && isIP(parsed.hostname) === 0 &&
      parsed.hostname.length <= 253;
  } catch { return false; }
}, "Enter a public website hostname without a path, port or credentials.");

function normaliseDomain(value: string) {
  const input = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  return new URL(input).hostname.toLowerCase().replace(/^www\./, "");
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  const requestedBusinessId = request.nextUrl.searchParams.get("businessId");
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const stats = {
    views: sql<number>`count(${trackingEvents.id})::int`,
    uniqueVisitors: sql<number>`count(distinct ${trackingEvents.visitorHash})::int`,
  };
  if (user.owner) {
    const sites = await getDb().select({
      id: trackingSites.id, businessId: trackingSites.businessId, name: trackingSites.name,
      domain: trackingSites.domain, publicKey: trackingSites.publicKey, status: trackingSites.status,
      createdAt: trackingSites.createdAt, ...stats,
    }).from(trackingSites)
      .leftJoin(trackingEvents, and(eq(trackingEvents.siteId, trackingSites.id), gte(trackingEvents.occurredAt, since)))
      .where(requestedBusinessId ? eq(trackingSites.businessId, requestedBusinessId) : undefined)
      .groupBy(trackingSites.id).orderBy(desc(trackingSites.createdAt)).limit(100);
    return NextResponse.json({ sites });
  }
  const conditions = requestedBusinessId
    ? and(eq(businessMemberships.userId, user.id), eq(trackingSites.businessId, requestedBusinessId))
    : eq(businessMemberships.userId, user.id);
  const sites = await getDb().select({
    id: trackingSites.id, businessId: trackingSites.businessId, name: trackingSites.name,
    domain: trackingSites.domain, publicKey: trackingSites.publicKey, status: trackingSites.status,
    createdAt: trackingSites.createdAt, ...stats,
  }).from(trackingSites)
    .innerJoin(businessMemberships, eq(businessMemberships.businessId, trackingSites.businessId))
    .leftJoin(trackingEvents, and(eq(trackingEvents.siteId, trackingSites.id), gte(trackingEvents.occurredAt, since)))
    .where(conditions).groupBy(trackingSites.id).orderBy(desc(trackingSites.createdAt)).limit(100);
  return NextResponse.json({ sites });
}

const createSchema = z.object({
  name: z.string().trim().min(2).max(180),
  domain: domainSchema,
  businessId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid site name and public domain." }, { status: 400 });
  const value = parsed.data;
  if (!(await allowAttempt(`tracking-site-create:${user.id}`, 20, 60 * 60 * 1000))) return NextResponse.json({ error: "Too many tracking sites created. Try again later." }, { status: 429 });
  if (!value.businessId && !user.owner) return NextResponse.json({ error: "A merchant tracking site must be linked to one of your businesses." }, { status: 403 });
  if (value.businessId) {
    const membership = await getDb().select({ id: businessMemberships.id }).from(businessMemberships)
      .where(and(eq(businessMemberships.businessId, value.businessId), eq(businessMemberships.userId, user.id))).limit(1);
    if (!membership.length && !user.owner) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  }

  const domain = normaliseDomain(value.domain);
  if (!domain || domain.includes("/") || domain.includes("@")) return NextResponse.json({ error: "Enter a valid hostname without a path." }, { status: 400 });
  const publicKey = randomBytes(24).toString("base64url");
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const created = await getDb().insert(trackingSites).values({
    name: value.name, domain, publicKey, ownerUserId: user.id,
    businessId: value.businessId ?? null, status: "pending_verification",
  }).returning({ id: trackingSites.id, name: trackingSites.name, domain: trackingSites.domain, publicKey: trackingSites.publicKey, status: trackingSites.status });
  await getDb().insert(trackingSiteVerifications).values({
    siteId: created[0].id,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt,
  });
  return NextResponse.json({
    site: created[0],
    verification: {
      status: "pending_verification",
      expiresAt: expiresAt.toISOString(),
      dns: { host: `_ekhaya-elevate-verification.${domain}`, type: "TXT", value: `ekhaya-elevate-verification=${token}` },
      html: { url: `https://${domain}/.well-known/ekhaya-elevate-verification.txt`, content: token },
    },
    consentNote: "Tracking remains disabled until domain ownership is verified and visitors grant analytics consent.",
  }, { status: 201 });
}
