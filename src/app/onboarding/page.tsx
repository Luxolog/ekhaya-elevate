import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth/server";
import { sql } from "@/db";
import BusinessSetupForm from "@/components/BusinessSetupForm";

export default async function OnboardingPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) redirect("/sign-in");
  const existing = await sql`
    SELECT b.name,b.industry,b.email,b.phone,b.website_url,b.province,b.city
    FROM business_memberships m JOIN businesses b ON b.id=m.business_id
    WHERE m.auth_user_id=${session.user.id} AND m.status='active'
    ORDER BY m.created_at ASC LIMIT 1
  `;
  const initial = existing[0] ? {
    name: existing[0].name || "", industry: existing[0].industry || "",
    email: existing[0].email || "", phone: existing[0].phone || "",
    websiteUrl: existing[0].website_url || "", province: existing[0].province || "",
    city: existing[0].city || ""
  } : undefined;
  return <main className="auth-shell"><section className="auth-card"><Link href="/dashboard" className="auth-brand">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">{initial ? "BUSINESS PROFILE" : "STEP 1 OF SETUP"}</p><h1>{initial ? "Update your business details" : "Set up your business workspace"}</h1><p>{initial ? "Keep your business information current. Your saved details will refresh your Discover profile review." : "Tell Elevate about your business. This creates your business profile, securely links your signed-in account as its owner and starts a 14-day trial."}</p><BusinessSetupForm initial={initial} /></section></main>;
}
