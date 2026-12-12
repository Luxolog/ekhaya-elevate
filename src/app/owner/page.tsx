import { requireOwner } from "@/lib/owner";
import { getDb } from "@/db";
import { businesses, businessMemberships, subscriptions, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  await requireOwner();
  const merchants = await getDb().select({
    businessId: businesses.id, businessName: businesses.name, industry: businesses.industry,
    city: businesses.city, onboardingStatus: businesses.onboardingStatus,
    merchantName: users.fullName, merchantEmail: users.email, accountStatus: users.status,
    emailVerifiedAt: users.emailVerifiedAt, subscriptionStatus: subscriptions.status,
    trialEndsAt: subscriptions.trialEndsAt, createdAt: businesses.createdAt,
  }).from(businesses)
    .innerJoin(businessMemberships, eq(businessMemberships.businessId, businesses.id))
    .innerJoin(users, eq(users.id, businessMemberships.userId))
    .leftJoin(subscriptions, eq(subscriptions.businessId, businesses.id))
    .orderBy(desc(businesses.createdAt)).limit(100);
  return <main className="auth-shell"><section className="auth-card auth-dashboard owner-dashboard">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">EKHAYA OWNER ADMINISTRATION</p><h1>Merchant overview</h1><p><Link className="auth-link" href="/owner/analytics/">Open website analytics and prospect tracking</Link></p><p><Link className="auth-link" href="/owner/website-intelligence/">Open Website Intelligence and SEO audits</Link></p><p><Link className="auth-link" href="/owner/prospects/">Open Prospect Management and sales pipeline</Link></p><p><Link className="auth-link" href="/owner/competitor-intelligence/">Open Competitor Intelligence comparisons</Link></p><p><Link className="auth-link" href="/owner/deployment-control/">Open Deployment Control and deployment approval</Link></p>
    <p className="auth-muted">Private administration view. Showing up to 100 merchant businesses.</p>
    <div className="dashboard-status"><strong>Businesses</strong><span>{merchants.length}</span><strong>Verified accounts</strong><span>{merchants.filter(x=>!!x.emailVerifiedAt).length}</span><strong>Trialing</strong><span>{merchants.filter(x=>x.subscriptionStatus==="trialing").length}</span></div>
    {merchants.length ? merchants.map(item=><article className="owner-merchant" key={item.businessId}>
      <div><strong>{item.businessName}</strong><span>{item.industry}{item.city ? " · " + item.city : ""}</span></div>
      <div><strong>{item.merchantName}</strong><span>{item.merchantEmail}</span></div>
      <div><span>Account: {item.accountStatus} · Email: {item.emailVerifiedAt ? "Verified" : "Pending"}</span><span>Subscription: {item.subscriptionStatus || "Not created"}</span></div>
      <small>Created {new Date(item.createdAt).toLocaleDateString("en-ZA")}</small>
      <Link className="auth-link" href={"/owner/businesses/" + item.businessId + "/"}>Inspect business workspace</Link>
    </article>) : <div className="dashboard-empty">No merchant businesses have been registered yet.</div>}
    <Link className="auth-link" href="/dashboard/">Back to merchant dashboard</Link>
  </section></main>;
}
