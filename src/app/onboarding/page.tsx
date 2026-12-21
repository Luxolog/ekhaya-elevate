import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth/server";
import { sql } from "@/db";
import BusinessSetupForm from "@/components/BusinessSetupForm";

export default async function OnboardingPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) redirect("/sign-in");
  const existing = await sql`
    SELECT b.name,b.industry,b.email,b.phone,b.website_url,b.province,b.city,
           p.primary_category,p.short_description,p.services,p.keywords,p.seo_title,p.seo_description,p.social_bio
    FROM business_memberships m JOIN businesses b ON b.id=m.business_id
    LEFT JOIN business_profiles p ON p.business_id=b.id
    WHERE m.auth_user_id=${session.user.id} AND m.status='active'
    ORDER BY m.created_at ASC LIMIT 1
  `;
  const row = existing[0];
  const initial = row ? {
    name: row.name || "", industry: row.industry || "", email: row.email || "",
    phone: row.phone || "", websiteUrl: row.website_url || "", province: row.province || "",
    city: row.city || "", primaryCategory: row.primary_category || "",
    shortDescription: row.short_description || "", servicesText: (row.services || []).join("\n"),
    keywordsText: (row.keywords || []).join("\n"), seoTitle: row.seo_title || "",
    seoDescription: row.seo_description || "", socialBio: row.social_bio || ""
  } : undefined;
  return <main className="auth-shell"><section className="auth-card"><Link href="/dashboard" className="auth-brand">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">{initial ? "BUSINESS PROFILE" : "STEP 1 OF SETUP"}</p><h1>{initial ? "Update your business and visibility profile" : "Set up your business workspace"}</h1><p>{initial ? "Edit your business details and the profile fields used in Discover. Save to refresh your recommendations." : "Tell Elevate about your business. This creates your business profile, securely links your signed-in account as its owner and starts a 14-day trial."}</p><BusinessSetupForm initial={initial} /></section></main>;
}
