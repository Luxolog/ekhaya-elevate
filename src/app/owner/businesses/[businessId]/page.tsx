import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  auditRecommendations,
  businesses,
  businessMemberships,
  businessProfiles,
  generatedContent,
  subscriptions,
  users,
  visibilityAudits,
} from "@/db/schema";
import { requireOwner } from "@/lib/owner";

export const dynamic = "force-dynamic";

function date(value: Date | string | null | undefined) {
  return value ? new Date(value).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" }) : "—";
}

export default async function OwnerBusinessDetailPage({ params }: { params: Promise<{ businessId: string }> }) {
  await requireOwner();
  const { businessId } = await params;
  const rows = await getDb().select({
    id: businesses.id,
    name: businesses.name,
    industry: businesses.industry,
    city: businesses.city,
    province: businesses.province,
    email: businesses.email,
    phone: businesses.phone,
    websiteUrl: businesses.websiteUrl,
    onboardingStatus: businesses.onboardingStatus,
    merchantName: users.fullName,
    merchantEmail: users.email,
    accountStatus: users.status,
    emailVerifiedAt: users.emailVerifiedAt,
    category: businessProfiles.primaryCategory,
    description: businessProfiles.longDescription,
    positioning: businessProfiles.positioningStatement,
    services: businessProfiles.services,
    keywords: businessProfiles.keywords,
    seoTitle: businessProfiles.seoTitle,
    seoDescription: businessProfiles.seoDescription,
    subscriptionStatus: subscriptions.status,
    trialStartsAt: subscriptions.trialStartsAt,
    trialEndsAt: subscriptions.trialEndsAt,
    activationFee: subscriptions.activationFee,
    monthlyFee: subscriptions.monthlyFee,
    nextBillingDate: subscriptions.nextBillingDate,
    suspendedAt: subscriptions.suspendedAt,
    cancelledAt: subscriptions.cancelledAt,
  }).from(businesses)
    .innerJoin(businessMemberships, eq(businessMemberships.businessId, businesses.id))
    .innerJoin(users, eq(users.id, businessMemberships.userId))
    .leftJoin(businessProfiles, eq(businessProfiles.businessId, businesses.id))
    .leftJoin(subscriptions, eq(subscriptions.businessId, businesses.id))
    .where(eq(businesses.id, businessId))
    .limit(1);
  const business = rows[0];
  if (!business) notFound();

  const audits = await getDb().select().from(visibilityAudits)
    .where(eq(visibilityAudits.businessId, businessId))
    .orderBy(desc(visibilityAudits.auditedAt)).limit(10);
  const recommendations = await getDb().select().from(auditRecommendations)
    .where(eq(auditRecommendations.businessId, businessId))
    .orderBy(desc(auditRecommendations.createdAt)).limit(30);
  const content = await getDb().select({
    id: generatedContent.id,
    title: generatedContent.title,
    contentType: generatedContent.contentType,
    channel: generatedContent.channel,
    status: generatedContent.status,
    createdAt: generatedContent.createdAt,
    approvedAt: generatedContent.approvedAt,
  }).from(generatedContent)
    .where(eq(generatedContent.businessId, businessId))
    .orderBy(desc(generatedContent.createdAt)).limit(30);

  return <main className="auth-shell"><section className="auth-card auth-dashboard owner-dashboard">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">OWNER · READ-ONLY BUSINESS INSPECTION</p>
    <h1>{business.name}</h1>
    <p className="auth-muted">{business.category || business.industry || "Business"} · {[business.city, business.province].filter(Boolean).join(", ") || "Location not supplied"}</p>
    <Link className="auth-link" href="/owner/">← Back to merchant overview</Link>

    <h2>Merchant account</h2>
    <div className="dashboard-status">
      <strong>Merchant</strong><span>{business.merchantName}</span>
      <strong>Email</strong><span>{business.merchantEmail} · {business.emailVerifiedAt ? "Verified" : "Not verified"}</span>
      <strong>Account status</strong><span>{business.accountStatus}</span>
      <strong>Business status</strong><span>{business.onboardingStatus}</span>
      <strong>Business contact</strong><span>{business.email || "—"} · {business.phone || "—"}</span>
      <strong>Website</strong><span>{business.websiteUrl || "—"}</span>
    </div>

    <h2>Business profile</h2>
    <div className="dashboard-status">
      <strong>Category</strong><span>{business.category || "—"}</span>
      <strong>Description</strong><span>{business.description || "—"}</span>
      <strong>Positioning</strong><span>{business.positioning || "—"}</span>
      <strong>Services</strong><span>{(business.services || []).join(", ") || "—"}</span>
      <strong>Keywords</strong><span>{(business.keywords || []).join(", ") || "—"}</span>
      <strong>SEO title</strong><span>{business.seoTitle || "—"}</span>
      <strong>SEO description</strong><span>{business.seoDescription || "—"}</span>
    </div>

    <h2>Subscription and trial</h2>
    <div className="dashboard-status">
      <strong>Status</strong><span>{business.subscriptionStatus || "No subscription"}</span>
      <strong>Trial started</strong><span>{date(business.trialStartsAt)}</span>
      <strong>Trial ends</strong><span>{date(business.trialEndsAt)}</span>
      <strong>Activation fee</strong><span>R{business.activationFee ?? "199.00"}</span>
      <strong>Monthly fee</strong><span>R{business.monthlyFee ?? "99.00"}</span>
      <strong>Next billing date</strong><span>{date(business.nextBillingDate)}</span>
      <strong>Suspended / cancelled</strong><span>{date(business.suspendedAt)} / {date(business.cancelledAt)}</span>
    </div>

    <h2>Visibility audit history ({audits.length})</h2>
    {audits.length ? audits.map(audit => <article className="owner-merchant" key={audit.id}>
      <strong>{audit.score ?? 0}/100 · {date(audit.auditedAt)}</strong><p>{audit.summary}</p>
    </article>) : <p className="auth-muted">No visibility audits recorded.</p>}

    <h2>Recommendations ({recommendations.length})</h2>
    {recommendations.length ? recommendations.map(item => <article className="owner-merchant" key={item.id}>
      <strong>{item.title}</strong><span>{item.priority} · {item.status} · {item.category}</span><p>{item.description}</p>
    </article>) : <p className="auth-muted">No recommendations recorded.</p>}

    <h2>Marketing content ({content.length})</h2>
    {content.length ? content.map(item => <article className="owner-merchant" key={item.id}>
      <strong>{item.title || item.contentType}</strong><span>{item.channel || "No channel"} · {item.status}</span><small>Created {date(item.createdAt)} · Approved {date(item.approvedAt)}</small>
    </article>) : <p className="auth-muted">No generated content recorded.</p>}
    <p className="auth-muted">This owner view is read-only. It does not expose draft body content, private credentials or payment gateway secrets.</p>
  </section></main>;
}
