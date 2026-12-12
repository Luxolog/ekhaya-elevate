"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import {
  activityLogs,
  auditRecommendations,
  businesses,
  businessMemberships,
  businessProfiles,
  visibilityAudits,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getBusinessSubscriptionAccess } from "@/lib/subscription";

export async function runVisibilityAuditAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login/");

  const businessId = String(formData.get("businessId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(businessId)) return;

  const membership = await getDb().select({ id: businessMemberships.id })
    .from(businessMemberships)
    .where(and(eq(businessMemberships.businessId, businessId), eq(businessMemberships.userId, user.id)))
    .limit(1);
  if (!membership.length) return;
  const access = await getBusinessSubscriptionAccess(businessId);
  if (!access.allowed) return;

  const rows = await getDb().select({
    name: businesses.name,
    industry: businesses.industry,
    websiteUrl: businesses.websiteUrl,
    province: businesses.province,
    city: businesses.city,
    email: businesses.email,
    phone: businesses.phone,
    whatsapp: businesses.whatsapp,
    hasGoogleBusinessProfile: businesses.hasGoogleBusinessProfile,
    metadata: businesses.metadata,
    category: businessProfiles.primaryCategory,
    description: businessProfiles.longDescription,
    positioningStatement: businessProfiles.positioningStatement,
    services: businessProfiles.services,
    keywords: businessProfiles.keywords,
    seoTitle: businessProfiles.seoTitle,
    seoDescription: businessProfiles.seoDescription,
  }).from(businesses)
    .innerJoin(businessProfiles, eq(businessProfiles.businessId, businesses.id))
    .where(eq(businesses.id, businessId))
    .limit(1);
  const business = rows[0];
  if (!business) return;

  const metadata = (business.metadata || {}) as Record<string, unknown>;
  const rawSocialLinks = metadata.socialLinks;
  const socialLinks = rawSocialLinks && typeof rawSocialLinks === "object"
    ? rawSocialLinks as Record<string, unknown>
    : {};
  const socialCount = Object.values(socialLinks)
    .filter((value) => typeof value === "string" && value.trim().length > 0).length;
  const services = business.services || [];
  const keywords = business.keywords || [];
  const contactEarned = (business.email ? 5 : 0) + (business.phone ? 5 : 0);

  const checks = [
    { key: "business_name", label: "Business name", weight: 8, earned: business.name.trim() ? 8 : 0, detail: business.name.trim() ? "A business name is supplied." : "No business name is recorded.", category: "profile", title: "Add a clear business name", description: "Use the name customers recognise so your profiles and marketing materials are consistent.", priority: "high" },
    { key: "category", label: "Business category", weight: 8, earned: business.category ? 8 : 0, detail: business.category ? "A primary category is recorded." : "A primary category is missing.", category: "discoverability", title: "Choose your primary business category", description: "Select the category that best describes what customers come to you for.", priority: "high" },
    { key: "description", label: "Business description", weight: 10, earned: business.description && business.description.trim().length >= 40 ? 10 : business.description ? 5 : 0, detail: business.description ? "A description is recorded; aim for at least 40 useful characters." : "No business description is recorded.", category: "content", title: "Write a useful business description", description: "Explain what you offer, who you serve and the area you serve. Aim for a clear, specific description.", priority: "high" },
    { key: "website", label: "Website address", weight: 0, earned: 0, detail: business.websiteUrl ? "A website address is supplied; it has not been crawled or verified." : "A website is optional and is not required for this profile-readiness score.", category: "discoverability", title: "", description: "", priority: "low" },
    { key: "location", label: "Service area", weight: 8, earned: (business.city ? 4 : 0) + (business.province ? 4 : 0), detail: (business.city ? "City or town supplied. " : "City or town missing. ") + (business.province ? "Province supplied." : "Province missing."), category: "local_visibility", title: "Add your service area", description: "Record the city or town and province you serve so customers can understand where your business operates.", priority: "medium" },
    { key: "contact", label: "Contact details", weight: 10, earned: contactEarned, detail: (business.email ? "Email supplied. " : "Email missing. ") + (business.phone ? "Phone supplied." : "Phone missing."), category: "conversion", title: "Complete your contact details", description: "Add a monitored business email address and a phone number so potential customers can reach you.", priority: "high" },
    { key: "whatsapp", label: "WhatsApp contact", weight: 4, earned: business.whatsapp ? 4 : 0, detail: business.whatsapp ? "A WhatsApp contact is supplied." : "No WhatsApp contact is supplied.", category: "conversion", title: "Add a WhatsApp contact", description: "If you serve customers on WhatsApp, add the business number and keep it monitored.", priority: "medium" },
    { key: "services", label: "Services or products", weight: 10, earned: services.length ? 10 : 0, detail: services.length + " service or product entries recorded.", category: "content", title: "List your services or products", description: "Add the main services or products customers can buy. Use clear names rather than broad labels.", priority: "high" },
    { key: "keywords", label: "Search keywords", weight: 10, earned: keywords.length ? 10 : 0, detail: keywords.length + " search keywords recorded.", category: "search", title: "Add customer search keywords", description: "List the phrases customers are likely to use when looking for your products or services.", priority: "medium" },
    { key: "social", label: "Social profiles", weight: 10, earned: Math.min(10, socialCount * 2.5), detail: socialCount + " social profile links supplied.", category: "social", title: "Complete your social profile links", description: "Add the social profiles your business actively maintains and make sure the links point to the correct pages.", priority: "medium" },
    { key: "seo_title", label: "SEO page title", weight: 6, earned: business.seoTitle ? 6 : 0, detail: business.seoTitle ? "An SEO title is supplied." : "No SEO title is supplied.", category: "search", title: "Write an SEO page title", description: "Create a concise title that names your business or service and includes the main search phrase.", priority: "medium" },
    { key: "seo_description", label: "SEO description", weight: 6, earned: business.seoDescription ? 6 : 0, detail: business.seoDescription ? "An SEO description is supplied." : "No SEO description is supplied.", category: "search", title: "Add an SEO description", description: "Summarise the service, location and value customers can expect in a clear search-result description.", priority: "medium" },
    { key: "positioning", label: "Brand positioning", weight: 5, earned: business.positioningStatement ? 5 : 0, detail: business.positioningStatement ? "A positioning statement is recorded." : "No positioning statement is recorded.", category: "brand", title: "Clarify your brand positioning", description: "State who you serve, the problem you solve and why customers should choose your business.", priority: "medium" },
    { key: "google_profile", label: "Google Business Profile", weight: 5, earned: business.hasGoogleBusinessProfile !== null ? 5 : 0, detail: business.hasGoogleBusinessProfile === true ? "You reported having a Google Business Profile; its status has not been independently verified." : business.hasGoogleBusinessProfile === false ? "You reported that you do not have a Google Business Profile." : "Google Business Profile status has not been recorded.", category: "local_visibility", title: business.hasGoogleBusinessProfile === false ? "Consider creating a Google Business Profile" : "Record your Google Business Profile status", description: "A Google Business Profile can help eligible local businesses appear in local search and Maps. It is optional; record your status and decide whether it suits your business.", priority: "medium" },
  ];

  const score = Math.round(checks.reduce((total, check) => total + check.earned, 0));
  const recommendations = checks.filter((check) => check.title && check.earned < check.weight);
  const now = new Date();

  await getDb().transaction(async (tx) => {
    const created = await tx.insert(visibilityAudits).values({
      businessId,
      score,
      scoreType: "profile_readiness",
      summary: "Profile readiness: " + score + "/100. This review uses information supplied in your business profile; it does not crawl your website or verify third-party listings.",
      evidence: {
        source: "merchant_supplied_profile",
        checkedAt: now.toISOString(),
        signals: checks.map((check) => ({
          key: check.key,
          label: check.label,
          weight: check.weight,
          earned: check.earned,
          complete: check.earned >= check.weight,
          detail: check.detail,
        })),
        limitation: "This is a profile-readiness assessment, not a live website crawl or independent third-party verification.",
      },
      auditedAt: now,
    }).returning({ id: visibilityAudits.id });
    const auditId = created[0]?.id;
    if (!auditId) throw new Error("The visibility review could not be saved.");

    if (recommendations.length) {
      await tx.insert(auditRecommendations).values(recommendations.map((item) => ({
        auditId,
        businessId,
        category: item.category,
        title: item.title,
        description: item.description,
        priority: item.priority,
        status: "pending",
        evidence: { signal: item.key, earned: item.earned, possible: item.weight },
      })));
    }

    await tx.update(businessProfiles).set({ completenessScore: score, updatedAt: now })
      .where(eq(businessProfiles.businessId, businessId));
    await tx.insert(activityLogs).values({
      businessId,
      actorId: user.id,
      action: "visibility.profile_readiness_audit_completed",
      entityType: "visibility_audit",
      entityId: auditId,
      details: { score, recommendationCount: recommendations.length },
    });
  });

  revalidatePath("/businesses/" + businessId + "/workspace/");
}

export async function updateRecommendationAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login/");

  const businessId = String(formData.get("businessId") || "");
  const recommendationId = String(formData.get("recommendationId") || "");
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(businessId) || !/^[0-9a-f-]{36}$/i.test(recommendationId)) return;
  if (!["pending", "in_progress", "completed", "dismissed"].includes(status)) return;

  const membership = await getDb().select({ id: businessMemberships.id })
    .from(businessMemberships)
    .where(and(eq(businessMemberships.businessId, businessId), eq(businessMemberships.userId, user.id)))
    .limit(1);
  if (!membership.length) return;
  const access = await getBusinessSubscriptionAccess(businessId);
  if (!access.allowed) return;

  const existing = await getDb().select({ status: auditRecommendations.status })
    .from(auditRecommendations)
    .where(and(eq(auditRecommendations.id, recommendationId), eq(auditRecommendations.businessId, businessId)))
    .limit(1);
  if (!existing.length) return;
  const previousStatus = existing[0].status;
  const updated = await getDb().update(auditRecommendations)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(auditRecommendations.id, recommendationId), eq(auditRecommendations.businessId, businessId)))
    .returning({ id: auditRecommendations.id });
  if (updated.length) {
    await getDb().insert(activityLogs).values({
      businessId,
      actorId: user.id,
      action: "visibility.recommendation_status_updated",
      entityType: "audit_recommendation",
      entityId: recommendationId,
      details: { fromStatus: previousStatus, toStatus: status },
    });
  }

  revalidatePath("/businesses/" + businessId + "/workspace/");
}
