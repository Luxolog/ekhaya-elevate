import { NextRequest, NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { businesses, businessMemberships, subscriptions, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  const configuredOwner = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!user || !user.owner || !configuredOwner || user.email.toLowerCase() !== configuredOwner) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const search = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) || "";
  const rows = await getDb().select({
    businessId: businesses.id, businessName: businesses.name, industry: businesses.industry,
    city: businesses.city, onboardingStatus: businesses.onboardingStatus,
    userId: users.id, merchantName: users.fullName, merchantEmail: users.email,
    accountStatus: users.status, emailVerifiedAt: users.emailVerifiedAt,
    subscriptionStatus: subscriptions.status, trialEndsAt: subscriptions.trialEndsAt,
    createdAt: businesses.createdAt,
  }).from(businesses)
    .innerJoin(businessMemberships, eq(businessMemberships.businessId, businesses.id))
    .innerJoin(users, eq(users.id, businessMemberships.userId))
    .leftJoin(subscriptions, eq(subscriptions.businessId, businesses.id))
    .where(search ? sql`(lower(${businesses.name}) LIKE ${"%" + search.toLowerCase() + "%"} OR lower(${users.email}) LIKE ${"%" + search.toLowerCase() + "%"})` : undefined)
    .orderBy(desc(businesses.createdAt))
    .limit(100);
  return NextResponse.json({ merchants: rows });
}
