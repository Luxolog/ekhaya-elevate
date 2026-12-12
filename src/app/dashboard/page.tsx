import { redirect } from "next/navigation";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/db";
import { businesses, businessMemberships } from "@/db/schema";
import LogoutButton from "./logout-button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login/");
  const ownedBusinesses = await getDb().select({
    id: businesses.id, name: businesses.name, industry: businesses.industry,
    city: businesses.city, onboardingStatus: businesses.onboardingStatus,
  }).from(businessMemberships)
    .innerJoin(businesses, eq(businessMemberships.businessId, businesses.id))
    .where(eq(businessMemberships.userId, user.id));
  return <main className="auth-shell"><section className="auth-card auth-dashboard">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">MERCHANT WORKSPACE</p>
    <h1>Welcome, {user.fullName}</h1>
    <p className="auth-muted">Your account is verified. This is your private business workspace.</p>
    {user.owner && <p><Link className="auth-link" href="/owner/">Open owner administration</Link></p>}
    <div className="dashboard-status"><strong>Account status</strong><span>Verified and active</span><strong>Email</strong><span>{user.email}</span><strong>Businesses</strong><span>{ownedBusinesses.length}</span></div>
    <div className="dashboard-businesses"><div className="dashboard-heading"><h2>My businesses</h2><Link className="auth-link" href="/onboarding/">Add a business</Link></div>
      {ownedBusinesses.length ? ownedBusinesses.map((business)=><article className="dashboard-business" key={business.id}><strong>{business.name}</strong><span>{[business.industry,business.city].filter(Boolean).join(" · ")||"Business profile"}</span><small>Onboarding: {business.onboardingStatus}</small><Link className="auth-link" href={"/businesses/"+business.id+"/workspace/"}>Open marketing workspace</Link><Link className="auth-link" href={"/businesses/"+business.id+"/edit/"}>Edit business profile</Link></article>) : <div className="dashboard-empty"><strong>Your business workspace is waiting.</strong><p>Add your business details to complete onboarding and activate your 14-day trial.</p><Link className="auth-button" href="/onboarding/">Start business onboarding</Link></div>}
    </div>
    <LogoutButton />
  </section></main>;
}
