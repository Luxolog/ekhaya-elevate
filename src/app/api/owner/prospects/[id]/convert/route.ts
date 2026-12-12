import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { businesses, businessMemberships, prospectActivities, users, websiteProspects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { allowAttempt, sameOrigin } from "@/lib/security";
import { matchesProspectBusinessDomain, isProspectConversionEligible } from "@/lib/prospect-workflows";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function ownerOnly() {
  const user = await getCurrentUser();
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  return user && user.owner && email && user.email.toLowerCase() === email ? user : null;
}
const schema = z.object({ confirm: z.literal(true) }).strict();
const slugify = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 150) || "business";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const owner = await ownerOnly();
  if (!owner) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  if (!(await allowAttempt("prospect-workflow:" + owner.id, 30))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Explicit conversion confirmation is required." }, { status: 400 });
  const { id } = await params;
  const db = getDb();
  try {
    const result = await db.transaction(async (tx) => {
      const rows = await tx.select().from(websiteProspects)
        .where(and(eq(websiteProspects.id, id), eq(websiteProspects.ownerUserId, owner.id), isNull(websiteProspects.archivedAt)))
        .limit(1).for("update");
      const prospect = rows[0];
      if (!prospect) return { kind: "missing" as const };
      if (prospect.convertedBusinessId || prospect.stage === "converted") return { kind: "already" as const, businessId: prospect.convertedBusinessId };
      if (!isProspectConversionEligible(prospect.stage, prospect.convertedBusinessId)) return { kind: "ineligible" as const };
      const existingBusinesses = prospect.websiteUrl
        ? await tx.select().from(businesses).where(isNotNull(businesses.websiteUrl))
        : [];
      let business = existingBusinesses.find((item) => matchesProspectBusinessDomain(prospect.websiteUrl, item.websiteUrl)) ?? null;
      let businessCreated = false;
      if (!business) {
        const slug = slugify(prospect.name) + "-" + prospect.id.slice(0, 8);
        const inserted = await tx.insert(businesses).values({
          name: prospect.name,
          slug,
          industry: prospect.industry,
          websiteUrl: prospect.websiteUrl,
          email: prospect.email,
          phone: prospect.phone,
          whatsapp: prospect.whatsapp,
          onboardingStatus: "draft",
          metadata: { source: "prospect_conversion", prospectId: prospect.id, convertedBy: owner.id },
        }).returning();
        business = inserted[0] ?? null;
        businessCreated = true;
      }
      if (!business) throw new Error("Business record could not be created.");
      let merchantUserLinked = false;
      if (prospect.email) {
        const registeredUsers = await tx.select().from(users).where(eq(users.emailNormalized, prospect.email.trim().toLowerCase())).limit(1);
        const merchantUser = registeredUsers[0];
        if (merchantUser && merchantUser.status === "active" && merchantUser.emailVerifiedAt) {
          const memberships = await tx.select({ id: businessMemberships.id }).from(businessMemberships)
            .where(eq(businessMemberships.businessId, business.id)).limit(1);
          const alreadyMember = await tx.select({ id: businessMemberships.id }).from(businessMemberships)
            .where(and(eq(businessMemberships.businessId, business.id), eq(businessMemberships.userId, merchantUser.id))).limit(1);
          if (!memberships.length || alreadyMember.length) {
            if (!alreadyMember.length) await tx.insert(businessMemberships).values({ businessId: business.id, userId: merchantUser.id, role: "owner" });
            merchantUserLinked = true;
          }
        }
      }
      await tx.update(websiteProspects).set({ convertedBusinessId: business.id, stage: "converted", updatedAt: new Date() })
        .where(and(eq(websiteProspects.id, id), eq(websiteProspects.ownerUserId, owner.id)));
      await tx.insert(prospectActivities).values({
        prospectId: id, ownerUserId: owner.id, actorUserId: owner.id, activityType: "converted",
        title: "Prospect converted to business record",
        body: businessCreated ? "A draft business record was created. Merchant onboarding and billing remain separate." : "An existing business record was linked. Merchant onboarding and billing remain separate.",
        metadata: { businessId: business.id, businessCreated, merchantUserLinked, onboardingStatus: business.onboardingStatus },
      });
      return { kind: "success" as const, businessId: business.id, businessCreated, merchantUserLinked, onboardingStatus: business.onboardingStatus };
    });
    if (result.kind === "missing") return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
    if (result.kind === "already") return NextResponse.json({ error: "This prospect has already been converted.", businessId: result.businessId }, { status: 409 });
    if (result.kind === "ineligible") return NextResponse.json({ error: "Lost or not-interested prospects cannot be converted." }, { status: 409 });
    return NextResponse.json({ conversion: result }, { status: 201 });
  } catch (error) {
    console.error("Prospect conversion failed", error);
    return NextResponse.json({ error: "Prospect conversion could not be completed." }, { status: 500 });
  }
}
