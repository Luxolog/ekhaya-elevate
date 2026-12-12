import { and, desc, eq, gte, sql } from "drizzle-orm";
import Link from "next/link";
import { getDb } from "@/db";
import { trackingEvents, trackingSites } from "@/db/schema";
import { requireOwner } from "@/lib/owner";
import TrackingSitesManager from "./tracking-sites-manager";

export const dynamic = "force-dynamic";

export default async function OwnerAnalyticsPage() {
  await requireOwner();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const db = getDb();

  const [totals, sites, pages, sources, daily] = await Promise.all([
    db.select({
      views: sql<number>`count(*)::int`,
      visitors: sql<number>`count(distinct ${trackingEvents.visitorHash})::int`,
      sessions: sql<number>`count(distinct ${trackingEvents.sessionHash})::int`,
    }).from(trackingEvents).where(gte(trackingEvents.occurredAt, since)),
    db.select({
      id: trackingSites.id, name: trackingSites.name, domain: trackingSites.domain,
      status: trackingSites.status,
      views: sql<number>`count(${trackingEvents.id})::int`,
      visitors: sql<number>`count(distinct ${trackingEvents.visitorHash})::int`,
    }).from(trackingSites)
      .leftJoin(trackingEvents, and(eq(trackingEvents.siteId, trackingSites.id), gte(trackingEvents.occurredAt, since)))
      .groupBy(trackingSites.id)
      .orderBy(desc(sql`count(${trackingEvents.id})`)).limit(20),
    db.select({
      path: trackingEvents.pagePath,
      views: sql<number>`count(*)::int`,
    }).from(trackingEvents).where(gte(trackingEvents.occurredAt, since))
      .groupBy(trackingEvents.pagePath).orderBy(desc(sql`count(*)`)).limit(10),
    db.select({
      source: trackingEvents.referrerHost,
      visits: sql<number>`count(*)::int`,
    }).from(trackingEvents).where(andDateFilterEvents(since))
      .groupBy(trackingEvents.referrerHost).orderBy(desc(sql`count(*)`)).limit(10),
    db.select({
      day: sql<string>`to_char(date_trunc('day', ${trackingEvents.occurredAt}), 'YYYY-MM-DD')`,
      views: sql<number>`count(*)::int`,
    }).from(trackingEvents).where(gte(trackingEvents.occurredAt, since))
      .groupBy(sql`date_trunc('day', ${trackingEvents.occurredAt})`)
      .orderBy(sql`date_trunc('day', ${trackingEvents.occurredAt})`),
  ]);

  return <main className="workspace-shell">
    <header className="workspace-topbar">
      <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
      <nav><Link className="auth-link" href="/owner/">Owner overview</Link><Link className="auth-link" href="/dashboard/">Dashboard</Link></nav>
    </header>
    <section className="workspace-hero">
      <div><p className="auth-eyebrow">EKHAYA ELEVATE · OWNER INTELLIGENCE</p><h1>Website analytics</h1><p>Aggregated tracking results for the last 30 days. Sites with no installed tracker show zero activity.</p></div>
      <aside className="workspace-score"><span>TRACKING SITES</span><strong>{sites.length}</strong><small>Registered sites</small></aside>
    </section>
    <section className="workspace-summary-grid">
      <article className="workspace-panel"><p className="workspace-kicker">PAGE VIEWS</p><h2>{totals[0]?.views ?? 0}</h2><p className="workspace-muted">Recorded consented page views</p></article>
      <article className="workspace-panel"><p className="workspace-kicker">UNIQUE BROWSERS</p><h2>{totals[0]?.visitors ?? 0}</h2><p className="workspace-muted">Pseudonymous visitor identifiers</p></article>
      <article className="workspace-panel"><p className="workspace-kicker">SESSIONS</p><h2>{totals[0]?.sessions ?? 0}</h2><p className="workspace-muted">Browser sessions measured</p></article>
    </section>
    <TrackingSitesManager />
    <section className="workspace-summary-grid">
      <article className="workspace-panel"><p className="workspace-kicker">TOP PAGES</p><h2>Most visited pages</h2>{pages.length ? pages.map((item) => <p key={item.path}>{item.path} <strong>{item.views}</strong></p>) : <p className="workspace-muted">No consented page views recorded yet.</p>}</article>
      <article className="workspace-panel"><p className="workspace-kicker">REFERRALS</p><h2>Where visitors came from</h2>{sources.length ? sources.map((item) => <p key={item.source || "direct"}>{item.source || "Direct / no referrer"} <strong>{item.visits}</strong></p>) : <p className="workspace-muted">Referral data will appear after tracking begins.</p>}</article>
    </section>
    <section className="workspace-panel workspace-section"><p className="workspace-kicker">SITE PERFORMANCE</p><h2>Tracked websites</h2>{sites.length ? sites.map((site) => <article className="tracking-site-card" key={site.id}><div><strong>{site.name}</strong><span>{site.domain} · {site.status}</span></div><p>{site.views} page views · {site.visitors} unique browsers</p></article>) : <p className="workspace-muted">Add an authorised website above to begin collecting real analytics.</p>}</section>
    <section className="workspace-panel workspace-section"><p className="workspace-kicker">DAILY ACTIVITY</p><h2>Page views by day</h2>{daily.length ? <div className="tracking-daily-list">{daily.map((item) => <div key={item.day}><span>{item.day}</span><strong>{item.views}</strong></div>)}</div> : <p className="workspace-muted">Daily activity will appear when tracking events arrive.</p>}</section>
    <p className="workspace-disclaimer">Analytics are collected only when the site owner installs the tracking script and the visitor has granted consent. These figures are not estimates or third-party traffic claims.</p>
  </main>;
}

function andDateFilter() {
  return sql`(${trackingEvents.occurredAt} >= ${new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)} OR ${trackingEvents.id} IS NULL)`;
}
function andDateFilterEvents(since: Date) {
  return sql`${trackingEvents.occurredAt} >= ${since} AND ${trackingEvents.referrerHost} IS NOT NULL`;
}
