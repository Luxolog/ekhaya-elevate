import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { businesses, businessMemberships, businessProfiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import EditBusinessForm from "./edit-business-form";

export const dynamic = "force-dynamic";

export default async function EditBusinessPage({ params }: { params: Promise<{ businessId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login/");
  const { businessId } = await params;
  const rows = await getDb().select({
    id: businesses.id, name: businesses.name, category: businessProfiles.primaryCategory,
    industry: businesses.industry, description: businessProfiles.longDescription,
    positioningStatement: businessProfiles.positioningStatement, services: businessProfiles.services,
    keywords: businessProfiles.keywords, socialBio: businessProfiles.socialBio,
    seoTitle: businessProfiles.seoTitle, seoDescription: businessProfiles.seoDescription,
    websiteUrl: businesses.websiteUrl, logoUrl: businesses.logoUrl, email: businesses.email, phone: businesses.phone,
    whatsapp: businesses.whatsapp, province: businesses.province, city: businesses.city,
    address: businesses.address, hasGoogleBusinessProfile: businesses.hasGoogleBusinessProfile,
    metadata: businesses.metadata,
  }).from(businessMemberships)
    .innerJoin(businesses, eq(businesses.id, businessMemberships.businessId))
    .innerJoin(businessProfiles, eq(businessProfiles.businessId, businesses.id))
    .where(and(eq(businessMemberships.userId, user.id), eq(businesses.id, businessId)))
    .limit(1);
  const business = rows[0];
  if (!business) notFound();
  const socialLinks = (business.metadata?.socialLinks || {}) as Record<string, string>;
  return <main className="auth-shell"><section className="auth-card auth-dashboard">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">BUSINESS PROFILE</p><h1>Edit your business</h1>
    <p className="auth-muted">Only members of this business can access or update these details.</p>
    <EditBusinessForm business={{
      id: business.id, name: business.name, category: business.category || "", industry: business.industry || "",
      description: business.description || "", positioningStatement: business.positioningStatement || "",
      servicesText: (business.services || []).join("\n"), keywordsText: (business.keywords || []).join("\n"),
      socialBio: business.socialBio || "", seoTitle: business.seoTitle || "", seoDescription: business.seoDescription || "",
      websiteUrl: business.websiteUrl || "", logoUrl: business.logoUrl || "", email: business.email || "",
      phone: business.phone || "", whatsapp: business.whatsapp || "", province: business.province || "",
      city: business.city || "", address: business.address || "", hasGoogleBusinessProfile: business.hasGoogleBusinessProfile,
      facebook: socialLinks.facebook || "", instagram: socialLinks.instagram || "", tiktok: socialLinks.tiktok || "", linkedin: socialLinks.linkedin || "",
    }} />
  </section></main>;
}
