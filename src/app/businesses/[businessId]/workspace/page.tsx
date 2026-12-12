import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  activityLogs,
  auditRecommendations,
  generatedContent,
  businesses,
  businessMemberships,
  businessProfiles,
  subscriptions,
  visibilityAudits,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getBusinessSubscriptionAccess } from "@/lib/subscription";
import { runVisibilityAuditAction, updateRecommendationAction } from "./actions";
import ContentStudio from "./content-studio";
import TrackingSitesManager from "@/components/tracking-sites-manager";

export const dynamic = "force-dynamic";

function formatDate(value: Date | string | null | undefined) {
  return value ? new Date(value).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

export default async function BusinessWorkspacePage({ params }: { params: Promise<{ businessId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login/");
  const { businessId } = await params;

  const rows = await getDb().select({
    id: businesses.id,
    name: businesses.name,
    industry: businesses.industry,
    city: businesses.city,
    email: businesses.email,
    phone: businesses.phone,
    whatsapp: businesses.whatsapp,
    websiteUrl: businesses.websiteUrl,
    logoUrl: businesses.logoUrl,
    category: businessProfiles.primaryCategory,
    description: businessProfiles.longDescription,
    services: businessProfiles.services,
    keywords: businessProfiles.keywords,
    positioningStatement: businessProfiles.positioningStatement,
    socialBio: businessProfiles.socialBio,
    seoTitle: businessProfiles.seoTitle,
    seoDescription: businessProfiles.seoDescription,
    metadata: businesses.metadata,
    completenessScore: businessProfiles.completenessScore,
    subscriptionStatus: subscriptions.status,
    trialEndsAt: subscriptions.trialEndsAt,
    activatedAt: subscriptions.activatedAt,
    nextBillingDate: subscriptions.nextBillingDate,
  }).from(businessMemberships)
    .innerJoin(businesses, eq(businesses.id, businessMemberships.businessId))
    .innerJoin(businessProfiles, eq(businessProfiles.businessId, businesses.id))
    .leftJoin(subscriptions, eq(subscriptions.businessId, businesses.id))
    .where(and(eq(businessMemberships.userId, user.id), eq(businesses.id, businessId)))
    .limit(1);

  const business = rows[0];
  if (!business) notFound();
  const subscriptionAccess = await getBusinessSubscriptionAccess(businessId);
  const trialDaysRemaining = business.trialEndsAt
    ? Math.max(0, Math.ceil((business.trialEndsAt.getTime() - Date.now()) / 86400000))
    : null;

  const audits = await getDb().select().from(visibilityAudits)
    .where(eq(visibilityAudits.businessId, businessId))
    .orderBy(desc(visibilityAudits.auditedAt))
    .limit(5);
  const latestAudit = audits[0];
  const metadata = (business.metadata || {}) as Record<string, unknown>;
  const socialLinks = metadata.socialLinks && typeof metadata.socialLinks === "object"
    ? metadata.socialLinks as Record<string, string>
    : {};
  const recommendations = latestAudit
    ? await getDb().select().from(auditRecommendations)
      .where(eq(auditRecommendations.auditId, latestAudit.id))
      .orderBy(desc(auditRecommendations.createdAt))
    : [];
  const recommendationHistory = await getDb().select({ entityId: activityLogs.entityId, details: activityLogs.details, createdAt: activityLogs.createdAt })
    .from(activityLogs).where(and(eq(activityLogs.businessId, businessId), eq(activityLogs.action, "visibility.recommendation_status_updated")))
    .orderBy(desc(activityLogs.createdAt)).limit(100);
  const drafts = await getDb().select({
    id: generatedContent.id,
    contentType: generatedContent.contentType,
    title: generatedContent.title,
    body: generatedContent.body,
    channel: generatedContent.channel,
    status: generatedContent.status,
    approvedAt: generatedContent.approvedAt,
    createdAt: generatedContent.createdAt,
  }).from(generatedContent)
    .where(eq(generatedContent.businessId, businessId))
    .orderBy(desc(generatedContent.createdAt))
    .limit(10);
  const evidence = (latestAudit?.evidence || {}) as Record<string, unknown>;
  const signals = Array.isArray(evidence.signals)
    ? evidence.signals as Array<{ key: string; label: string; weight: number; earned: number; complete: boolean; detail: string }>
    : [];
  const previousEvidence = (audits[1]?.evidence || {}) as Record<string, unknown>;
  const previousSignals = Array.isArray(previousEvidence.signals)
    ? previousEvidence.signals as Array<{ key: string; earned: number }>
    : [];
  const previousSignalScores = new Map<string, number>(previousSignals.map((signal) => [signal.key, signal.earned]));
  const auditScoreChange = latestAudit && audits[1] && latestAudit.score !== null && audits[1].score !== null
    ? latestAudit.score - audits[1].score
    : null;

  return (
    <main className="workspace-shell">
      <header className="workspace-topbar">
        <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
        <nav>
          <Link className="auth-link" href="/dashboard/">Merchant dashboard</Link>
          <Link className="auth-link" href={"/businesses/" + businessId + "/edit/"}>Edit profile</Link>
        </nav>
      </header>

      <section className="workspace-hero">
        <div>
          <p className="auth-eyebrow">YOUR MARKETING WORKSPACE</p>
          <div className="workspace-brand-heading">{business.logoUrl && <Image src={business.logoUrl} alt={business.name + " logo"} width={64} height={64} unoptimized />}<h1>{business.name}</h1></div>
          <p>{[business.category, business.industry, business.city].filter(Boolean).join(" · ")}</p>
          <div className="workspace-actions">
            <Link className="auth-button workspace-secondary" href={"/businesses/" + businessId + "/edit/"}>Complete business profile</Link>
            <form action={runVisibilityAuditAction}>
              <input type="hidden" name="businessId" value={businessId} />
              <button className="auth-button" type="submit">Run profile readiness audit</button>
            </form>
          </div>
        </div>
        <aside className="workspace-score">
          <span>PROFILE READINESS</span>
          <strong>{latestAudit ? String(latestAudit.score ?? 0) + "/100" : "—"}</strong>
          <small>{latestAudit ? "Last reviewed " + formatDate(latestAudit.auditedAt) : "Run your first review to see your score."}</small>
        </aside>
      </section>

      <section className="workspace-summary-grid">
        <article className="workspace-panel">
          <p className="workspace-kicker">BUSINESS PROFILE</p>
          <h2>Your foundations</h2>
          <dl className="workspace-details">
            <div><dt>Website</dt><dd>{business.websiteUrl || "Not added"}</dd></div>
            <div><dt>Business email</dt><dd>{business.email || "Not added"}</dd></div>
            <div><dt>Phone / WhatsApp</dt><dd>{[business.phone, business.whatsapp].filter(Boolean).join(" · ") || "Not added"}</dd></div>
            <div><dt>Services or products</dt><dd>{(business.services || []).length ? business.services.join(", ") : "Not added"}</dd></div>
            <div><dt>Search keywords</dt><dd>{(business.keywords || []).length ? business.keywords.join(", ") : "Not added"}</dd></div>
            <div><dt>Brand positioning</dt><dd>{business.positioningStatement || "Not added"}</dd></div>
            <div><dt>Social bio</dt><dd>{business.socialBio || "Not added"}</dd></div>
            <div><dt>Social profiles</dt><dd>{Object.entries(socialLinks).filter((entry) => entry[1]).map((entry) => entry[0]).join(", ") || "Not added"}</dd></div>
            <div><dt>SEO title</dt><dd>{business.seoTitle || "Not added"}</dd></div>
            <div><dt>SEO description</dt><dd>{business.seoDescription || "Not added"}</dd></div>
          </dl>
        </article>

        <article className="workspace-panel">
          <p className="workspace-kicker">SUBSCRIPTION</p>
          <h2>{subscriptionAccess.allowed ? (business.subscriptionStatus === "trialing" ? "Trial active" : "Subscription active") : subscriptionAccess.reason === "expired" ? "Trial expired" : subscriptionAccess.reason === "missing" ? "No subscription" : "Suspended"}</h2>
          <p className="workspace-muted">14-day trial · R199 once-off activation · R99 monthly.</p>
          <div className="workspace-trial">
            <span>Trial ends</span>
            <strong>{formatDate(business.trialEndsAt)}</strong>
            {business.subscriptionStatus === "trialing" && <><span>Days remaining</span><strong>{trialDaysRemaining}</strong></>}
            <span>Payment status</span><strong>{business.activatedAt ? "Activation recorded" : "Not paid / not activated"}</strong>
            <span>Next renewal</span><strong>{business.nextBillingDate ? formatDate(business.nextBillingDate) : "Not scheduled"}</strong>
          </div>
          {!subscriptionAccess.allowed && <p className="workspace-disclaimer">Your trial or subscription is not currently active. Your saved business information and previous drafts remain available, but new audits, recommendation updates and AI draft actions are paused until access is restored.</p>}
          {subscriptionAccess.allowed && business.subscriptionStatus === "trialing" && <p className="workspace-muted">Your trial is active. Payment processing is not connected, so no payment has been taken.</p>}
        </article>
      </section>

      <section className="workspace-panel workspace-section">
        <div className="workspace-section-heading">
          <div><p className="workspace-kicker">PRIORITISED ACTION PLAN</p><h2>What to improve next</h2></div>
          {latestAudit && <span className="workspace-muted">{recommendations.length} recommendations from latest review</span>}
        </div>
        {!latestAudit ? <p className="workspace-muted">Your first profile-readiness review will create an evidence-based action list from the information in your business profile.</p> :
          recommendations.length ? <div className="workspace-recommendations">
            {recommendations.map((item) => (
              <article className="workspace-recommendation" key={item.id}>
                <div>
                  <span className={"workspace-priority priority-" + item.priority}>{item.priority}</span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <small>{item.category.replaceAll("_", " ")}</small>
                  <details className="workspace-recommendation-history"><summary>View status history and evidence</summary><p>Audit evidence: {JSON.stringify(item.evidence || {})}</p>{recommendationHistory.filter(entry => entry.entityId === item.id).map((entry,index)=><p key={entry.entityId+"-"+index}>Status: {String((entry.details as Record<string,unknown>)?.status || "updated")} · {formatDate(entry.createdAt)}</p>)}{!recommendationHistory.some(entry=>entry.entityId===item.id)&&<p>No status changes recorded yet.</p>}</details>
                </div>
                <form action={updateRecommendationAction} className="workspace-status-form">
                  <input type="hidden" name="businessId" value={businessId} />
                  <input type="hidden" name="recommendationId" value={item.id} />
                  <select name="status" defaultValue={item.status} aria-label={"Update status for " + item.title}>
                    <option value="pending">To do</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                    <option value="dismissed">Dismissed</option>
                  </select>
                  <button type="submit">Save</button>
                </form>
              </article>
            ))}
          </div> : <p className="workspace-muted">No outstanding recommendations from the latest review. Run another review after updating your profile.</p>}
      </section>

      <TrackingSitesManager businessId={businessId} />

      <ContentStudio businessId={businessId} initialDrafts={drafts.map((draft) => ({
        ...draft,
        createdAt: draft.createdAt.toISOString(),
        approvedAt: draft.approvedAt?.toISOString() || null,
      }))} />

      {latestAudit && <section className="workspace-summary-grid">
        <article className="workspace-panel">
          <p className="workspace-kicker">AUDIT EVIDENCE</p>
          <h2>What was checked</h2>
          <div className="workspace-signals">
            {signals.map((signal) => {
              const previousScore = previousSignalScores.get(signal.key);
              const change = previousScore === undefined ? null : signal.earned - previousScore;
              return <div key={signal.key}>
                <span>{signal.label}</span>
                <strong>{signal.earned}/{signal.weight}</strong>
                <small>{signal.detail}</small>
                <small>{change === null ? "No previous comparison" : change > 0 ? "Improved by " + change + " point(s)" : change < 0 ? "Decreased by " + Math.abs(change) + " point(s)" : "Unchanged since previous review"}</small>
              </div>;
            })}
          </div>
          <p className="workspace-disclaimer">{String(evidence.limitation || "This review uses merchant-supplied profile information only.")}</p>
        </article>
        <article className="workspace-panel">
          <p className="workspace-kicker">AUDIT HISTORY</p>
          <h2>Previous reviews</h2>
          {auditScoreChange !== null && <p className="workspace-muted">Overall change since the previous review: {auditScoreChange > 0 ? "+" : ""}{auditScoreChange} points.</p>}
          <div className="workspace-history">
            {audits.map((audit) => (
              <div key={audit.id}><strong>{audit.score ?? 0}/100</strong><span>{formatDate(audit.auditedAt)}</span><small>{audit.summary}</small></div>
            ))}
          </div>
        </article>
      </section>}
    </main>
  );
}
