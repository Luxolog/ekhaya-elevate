import { and, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { businessMemberships, trackingSites, trackingSiteVerifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z.object({
  status: z.enum(["active", "paused"]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  if (!(await sameOrigin(request))) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  if (!(await allowAttempt(`tracking-site-update:${user.id}`, 30, 60_000))) {
    return NextResponse.json({ error: "Too many tracking-site changes. Please try again shortly." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });
  }

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose an active or paused tracking status." }, { status: 400 });
  }

  const db = getDb();
  const [site] = await db.select({
    id: trackingSites.id,
    businessId: trackingSites.businessId,
    ownerUserId: trackingSites.ownerUserId,
  }).from(trackingSites).where(eq(trackingSites.id, id)).limit(1);

  if (!site) return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });

  const isSiteOwner = site.ownerUserId === user.id;
  const isPlatformOwner = user.owner === true;
  let isBusinessMember = false;
  if (site.businessId && !isSiteOwner && !isPlatformOwner) {
    const membership = await db.select({ id: businessMemberships.id }).from(businessMemberships)
      .where(and(
        eq(businessMemberships.businessId, site.businessId),
        eq(businessMemberships.userId, user.id),
      )).limit(1);
    isBusinessMember = membership.length > 0;
  }

  if (!isSiteOwner && !isPlatformOwner && !isBusinessMember) {
    return NextResponse.json({ error: "Tracking site not found." }, { status: 404 });
  }

  if (parsed.data.status === "active") {
    const verified = await db.select({ id: trackingSiteVerifications.id }).from(trackingSiteVerifications)
      .where(and(eq(trackingSiteVerifications.siteId, id), eq(trackingSiteVerifications.verifiedAt, sql`(SELECT max(verified_at) FROM tracking_site_verifications WHERE site_id = ${id})`))).limit(1);
    if (!verified.length) {
      return NextResponse.json({ error: "Domain ownership must be verified before tracking can be activated." }, { status: 409 });
    }
  }

  const [updated] = await db.update(trackingSites).set({
    status: parsed.data.status,
    updatedAt: new Date(),
  }).where(eq(trackingSites.id, id)).returning({
    id: trackingSites.id,
    name: trackingSites.name,
    domain: trackingSites.domain,
    status: trackingSites.status,
  });

  return NextResponse.json({ site: updated });
}
