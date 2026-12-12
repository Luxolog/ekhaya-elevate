import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { activityLogs, businesses, businessMemberships, businessProfiles, subscriptions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const httpUrl = z.string().trim().url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "http:" || protocol === "https:";
}, "Use a valid HTTP or HTTPS URL.");
const schema = z.object({
  name: z.string().trim().min(2).max(180),
  category: z.string().trim().min(2).max(120),
  industry: z.string().trim().min(2).max(120),
  description: z.string().trim().max(3000).optional().default(""),
  positioningStatement: z.string().trim().max(500).optional().default(""),
  socialBio: z.string().trim().max(500).optional().default(""),
  seoTitle: z.string().trim().max(70).optional().default(""),
  seoDescription: z.string().trim().max(170).optional().default(""),
  services: z.array(z.string().trim().min(1).max(120)).max(30).optional().default([]),
  keywords: z.array(z.string().trim().min(1).max(100)).max(30).optional().default([]),
  websiteUrl: z.union([httpUrl, z.literal("")]).optional().default(""),
  logoUrl: z.union([httpUrl, z.literal("")]).optional().default(""),
  email: z.union([z.email(), z.literal("")]).optional().default(""),
  phone: z.string().max(40).optional().default(""),
  whatsapp: z.string().max(40).optional().default(""),
  countryCode: z.string().length(2).default("ZA"),
  province: z.string().max(80).optional().default(""),
  city: z.string().max(100).optional().default(""),
  address: z.string().max(500).optional().default(""),
  hasGoogleBusinessProfile: z.boolean().nullable().optional().default(null),
  socialLinks: z.record(z.string(), z.union([httpUrl, z.literal("")])).optional().default({}),
});

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Check the business details and try again." }, { status: 400 });
    const value = parsed.data;
    const slugBase = value.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 150) || "business";
    const slug = `${slugBase}-${randomBytes(3).toString("hex")}`;
    const trialStartsAt = new Date();
    const trialEndsAt = new Date(trialStartsAt.getTime() + 14 * 24 * 60 * 60 * 1000);

    const result = await getDb().transaction(async (tx) => {
      const created = await tx.insert(businesses).values({
        name: value.name, slug, industry: value.industry, websiteUrl: value.websiteUrl || null, logoUrl: value.logoUrl || null,
        email: value.email || user.email, phone: value.phone || null, whatsapp: value.whatsapp || null,
        countryCode: value.countryCode.toUpperCase(), province: value.province || null, city: value.city || null,
        address: value.address || null, hasGoogleBusinessProfile: value.hasGoogleBusinessProfile,
        onboardingStatus: "completed", metadata: { socialLinks: value.socialLinks },
      }).returning({ id: businesses.id });
      const businessId = created[0]?.id;
      if (!businessId) throw new Error("Business profile could not be created.");
      await tx.insert(businessMemberships).values({ businessId, userId: user.id, role: "owner" });
      await tx.insert(businessProfiles).values({
        businessId, primaryCategory: value.category,
        shortDescription: value.description.slice(0, 500), longDescription: value.description,
        positioningStatement: value.positioningStatement || null, socialBio: value.socialBio || null,
        seoTitle: value.seoTitle || null, seoDescription: value.seoDescription || null,
        services: value.services, keywords: value.keywords,
      });
      await tx.insert(subscriptions).values({
        businessId, status: "trialing", trialStartsAt, trialEndsAt,
        activationFee: "199.00", monthlyFee: "99.00", billingDay: 1, graceEndsOnDay: 5,
      });
      await tx.insert(activityLogs).values({
        businessId, actorId: user.id, action: "business.onboarding_completed",
        entityType: "business", entityId: businessId, details: { source: "merchant_onboarding" },
      });
      return businessId;
    });
    return NextResponse.json({ message: "Your business profile has been created.", businessId: result }, { status: 201 });
  } catch (error) {
    console.error("Business onboarding failed", error);
    return NextResponse.json({ error: "We could not save your business profile. Please try again." }, { status: 500 });
  }
}
