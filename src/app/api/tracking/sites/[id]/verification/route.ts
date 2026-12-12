import { randomBytes, createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { businessMemberships, trackingSites, trackingSiteVerifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  if (!(await allowAttempt(`tracking-domain-challenge:${user.id}`, 5, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many challenge requests. Try again later." }, { status: 429 });
  }
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });
  const db = getDb();
  const [site] = await db.select({
    id: trackingSites.id, domain: trackingSites.domain, status: trackingSites.status,
    ownerUserId: trackingSites.ownerUserId, businessId: trackingSites.businessId,
  }).from(trackingSites).where(eq(trackingSites.id, id)).limit(1);
  if (!site) return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });
  let authorised = site.ownerUserId === user.id || user.owner === true;
  if (!authorised && site.businessId) {
    const membership = await db.select({ id: businessMemberships.id }).from(businessMemberships)
      .where(and(eq(businessMemberships.businessId, site.businessId), eq(businessMemberships.userId, user.id))).limit(1);
    authorised = membership.length > 0;
  }
  if (!authorised) return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });
  if (site.status === "active" || site.status === "paused") {
    return NextResponse.json({ error: "This website is already verified. Pause or manage tracking instead." }, { status: 409 });
  }
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db.insert(trackingSiteVerifications).values({
    siteId: id,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt,
  });
  await db.update(trackingSites).set({ status: "pending_verification", updatedAt: new Date() }).where(eq(trackingSites.id, id));
  return NextResponse.json({
    verification: {
      status: "pending_verification",
      expiresAt: expiresAt.toISOString(),
      dns: { host: `_ekhaya-elevate-verification.${site.domain}`, type: "TXT", value: `ekhaya-elevate-verification=${token}` },
      html: { url: `https://${site.domain}/.well-known/ekhaya-elevate-verification.txt`, content: token },
    },
  }, { status: 201 });
}
