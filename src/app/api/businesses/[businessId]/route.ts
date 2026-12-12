import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { businesses, businessMemberships, businessProfiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const httpUrl = z.string().trim().url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "http:" || protocol === "https:";
}, "Use a valid HTTP or HTTPS URL.");
const schema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  category: z.string().trim().min(2).max(120).optional(),
  industry: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(3000).optional(),
  positioningStatement: z.string().trim().max(500).optional(),
  socialBio: z.string().trim().max(500).optional(),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(170).optional(),
  services: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  keywords: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  websiteUrl: z.union([httpUrl, z.literal("")]).optional(),
  logoUrl: z.union([httpUrl, z.literal("")]).optional(),
  email: z.union([z.email(), z.literal("")]).optional(),
  phone: z.string().max(40).optional(),
  whatsapp: z.string().max(40).optional(),
  province: z.string().max(80).optional(),
  city: z.string().max(100).optional(),
  address: z.string().max(500).optional(),
  hasGoogleBusinessProfile: z.boolean().nullable().optional(),
  socialLinks: z.record(z.string(), z.union([httpUrl, z.literal("")])).optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export async function PATCH(request: NextRequest, context: { params: Promise<{ businessId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  if (!(await sameOrigin(request))) return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  try {
    const { businessId } = await context.params;
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Check the business details and try again." }, { status: 400 });
    const membership = await getDb().select({ id: businessMemberships.id })
      .from(businessMemberships)
      .where(and(eq(businessMemberships.businessId, businessId), eq(businessMemberships.userId, user.id)))
      .limit(1);
    if (!membership.length) return NextResponse.json({ error: "Business not found." }, { status: 404 });
    const value = parsed.data;
    await getDb().transaction(async (tx) => {
      const businessUpdate: Partial<typeof businesses.$inferInsert> = {};
      if (value.name !== undefined) businessUpdate.name = value.name;
      if (value.industry !== undefined) businessUpdate.industry = value.industry;
      if (value.websiteUrl !== undefined) businessUpdate.websiteUrl = value.websiteUrl || null;
      if (value.logoUrl !== undefined) businessUpdate.logoUrl = value.logoUrl || null;
      if (value.email !== undefined) businessUpdate.email = value.email || null;
      if (value.phone !== undefined) businessUpdate.phone = value.phone || null;
      if (value.whatsapp !== undefined) businessUpdate.whatsapp = value.whatsapp || null;
      if (value.province !== undefined) businessUpdate.province = value.province || null;
      if (value.city !== undefined) businessUpdate.city = value.city || null;
      if (value.address !== undefined) businessUpdate.address = value.address || null;
      if (value.hasGoogleBusinessProfile !== undefined) businessUpdate.hasGoogleBusinessProfile = value.hasGoogleBusinessProfile;
      if (value.socialLinks !== undefined) {
        const existing = await tx.select({ metadata: businesses.metadata })
          .from(businesses)
          .where(eq(businesses.id, businessId))
          .limit(1);
        const existingMetadata = (existing[0]?.metadata ?? {}) as Record<string, unknown>;
        businessUpdate.metadata = { ...existingMetadata, socialLinks: value.socialLinks };
      }
      if (Object.keys(businessUpdate).length) {
        businessUpdate.updatedAt = new Date();
        await tx.update(businesses).set(businessUpdate).where(eq(businesses.id, businessId));
      }
      const profileUpdate: Partial<typeof businessProfiles.$inferInsert> = {};
      if (value.category !== undefined) profileUpdate.primaryCategory = value.category;
      if (value.description !== undefined) {
        profileUpdate.shortDescription = value.description.slice(0, 500);
        profileUpdate.longDescription = value.description;
      }
      if (value.positioningStatement !== undefined) profileUpdate.positioningStatement = value.positioningStatement || null;
      if (value.socialBio !== undefined) profileUpdate.socialBio = value.socialBio || null;
      if (value.seoTitle !== undefined) profileUpdate.seoTitle = value.seoTitle || null;
      if (value.seoDescription !== undefined) profileUpdate.seoDescription = value.seoDescription || null;
      if (value.services !== undefined) profileUpdate.services = value.services;
      if (value.keywords !== undefined) profileUpdate.keywords = value.keywords;
      if (Object.keys(profileUpdate).length) {
        profileUpdate.updatedAt = new Date();
        await tx.update(businessProfiles).set(profileUpdate).where(eq(businessProfiles.businessId, businessId));
      }
    });
    return NextResponse.json({ message: "Business profile updated." });
  } catch (error) {
    console.error("Business profile update failed", error);
    return NextResponse.json({ error: "We could not update this business profile." }, { status: 500 });
  }
}
