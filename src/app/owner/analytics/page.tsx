import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import Link from "next/link";
import { getDb } from "@/db";
import { prospectActivities, prospectAudits, prospectReports, prospectServices, trackingEvents, trackingSites, websiteAudits, websiteProspects } from "@/db/schema";
import { requireOwner } from "@/lib/owner";
import TrackingSitesManager from "@/components/tracking-sites-manager";

export const dynamic = "force-dynamic";
type Search = { range?: string; from?: string; to?: string };
function dateOnly(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isNaN(date.getTime()) ? null : date;
}
export default async function OwnerAnalyticsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireOwner();
  const params = await searchParams;
  const range = ["7d", "30d", "90d", "year", "all", "custom"].includes(params.range || "") ? params.range! : "30d";
  const now = new Date();
  let since: Date | null = null;
  let until: Date | null = null;
  if (range === "7d") since = new Date(now.getTime() - 7 * 86400000);
  if (range === "30d") since = new Date(now.getTime() - 30 * 86400000);
  if (range === "90d") since = new Date(now.getTime() - 90 * 86400000);
  if (range === "year") since = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  if (range === "custom") {
    since = dateOnly(params.from);
    const end = dateOnly(params.to);
    until = end ? new Date(end.getTime() + 86400000) : null;
  }
  const eventFilters = [eq(trackingSites.ownerUserId, user.id), ...(since ? [gte(trackingEvents.occurredAt, since)] : []), ...(until ? [lt(trackingEvents.occurredAt, until)] : [])];
  const prospectFilters = [eq(websiteProspects.ownerUserId, user.id), ...(since ? [gte(websiteProspects.createdAt, since)] : []), ...(until ? [lt(websiteProspects.createdAt, until)] : [])];
  const auditFilters = [eq(websiteAudits.ownerUserId, user.id), ...(since ? [gte(websiteAudits.createdAt, since)] : []), ...(until ? [lt(websiteAudits.createdAt, until)] : [])];
  const reportFilters = [eq(prospectReports.ownerUserId, user.id), ...(since ? [gte(prospectReports.createdAt, since)] : []), ...(until ? [lt(prospectReports.createdAt, until)] : [])];
  const db = getDb();
  const [totals, sites, pages, sources, daily, prospectTotals, stages, leadSources, industries, followups, auditTotals, reportTotals, proposalTotals, recentActivities] = await Promise.all([
    db.select({ views: sql<number>`count(*)::int`, visitors: sql<number>`count(distinct ${trackingEvents.visitorHash})::int`, sessions: sql<number>`count(distinct ${trackingEvents.sessionHash})::int` })
      .from(trackingEvents).innerJoin(trackingSites, eq(trackingEvents.siteId, trackingSites.id)).where(and(...eventFilters)),
    db.select({ id: trackingSites.id, name: trackingSites.name, domain: trackingSites.domain, status: trackingSites.status, views: sql<number>`count(${trackingEvents.id})::int`, visitors: sql<number>`count(distinct ${trackingEvents.visitorHash})::int` })
      .from(trackingSites).leftJoin(trackingEvents, and(eq(trackingEvents.siteId, trackingSites.id), ...(since ? [gte(trackingEvents.occurredAt, since)] : []), ...(until ? [lt(trackingEvents.occurredAt, until)] : [])))
      .where(eq(trackingSites.ownerUserId, user.id)).groupBy(trackingSites.id).orderBy(desc(sql`count(${trackingEvents.id})`)).limit(20),
    db.select({ path: trackingEvents.pagePath, views: sql<number>`count(*)::int` }).from(trackingEvents).innerJoin(trackingSites, eq(trackingEvents.siteId, trackingSites.id))
      .where(and(...eventFilters)).groupBy(trackingEvents.pagePath).orderBy(desc(sql`count(*)`)).limit(10),
    db.select({ source: trackingEvents.referrerHost, visits: sql<number>`count(*)::int` }).from(trackingEvents).innerJoin(trackingSites, eq(trackingEvents.siteId, trackingSites.id))
      .where(and(...eventFilters, sql`${trackingEvents.referrerHost} IS NOT NULL`)).groupBy(trackingEvents.referrerHost).orderBy(desc(sql`count(*)`)).limit(10),
    db.select({ day: sql<string>`to_char(date_trunc('day', ${trackingEvents.occurredAt}), 'YYYY-MM-DD')`, views: sql<number>`count(*)::int` }).from(trackingEvents).innerJoin(trackingSites, eq(trackingEvents.siteId, trackingSites.id))
      .where(and(...eventFilters)).groupBy(sql`date_trunc('day', ${trackingEvents.occurredAt})`).orderBy(sql`date_trunc('day', ${trackingEvents.occurredAt})`),
    db.select({ total: sql<number>`count(*)::int`, converted: sql<number>`count(*) FILTER (WHERE ${websiteProspects.stage} = 'converted')::int`, lost: sql<number>`count(*) FILTER (WHERE ${websiteProspects.stage} = 'lost')::int`, estimatedValue: sql<string>`coalesce(sum(${websiteProspects.estimatedValue}) FILTER (WHERE ${websiteProspects.stage} NOT IN ('converted','lost','not_interested')),0)::text` })
      .from(websiteProspects).where(and(...prospectFilters)),
    db.select({ stage: websiteProspects.stage, total: sql<number>`count(*)::int` }).from(websiteProspects).where(and(...prospectFilters)).groupBy(websiteProspects.stage).orderBy(desc(sql`count(*)`)),
    db.select({ source: websiteProspects.leadSource, total: sql<number>`count(*)::int` }).from(websiteProspects)
      .where(and(...prospectFilters, sql`${websiteProspects.leadSource} IS NOT NULL`)).groupBy(websiteProspects.leadSource).orderBy(desc(sql`count(*)`)),
    db.select({ industry: websiteProspects.industry, total: sql<number>`count(*)::int` }).from(websiteProspects)
      .where(and(...prospectFilters, sql`${websiteProspects.industry} IS NOT NULL`)).groupBy(websiteProspects.industry).orderBy(desc(sql`count(*)`)),
    db.select({ overdue: sql<number>`count(*) FILTER (WHERE ${websiteProspects.nextFollowUpAt} < now())::int`, upcoming: sql<number>`count(*) FILTER (WHERE ${websiteProspects.nextFollowUpAt} >= now())::int` })
      .from(websiteProspects).where(and(...prospectFilters, sql`${websiteProspects.nextFollowUpAt} IS NOT NULL`)),
    db.select({ total: sql<number>`count(*)::int`, averageScore: sql<number>`coalesce(round(avg(${websiteAudits.score})),0)::int` }).from(websiteAudits).where(and(...auditFilters)),
    db.select({ total: sql<number>`count(*)::int` }).from(prospectReports).where(and(...reportFilters)),
    db.select({ total: sql<string>`coalesce(sum(${prospectServices.proposedPrice}),0)::text` }).from(prospectServices)
      .where(and(eq(prospectServices.ownerUserId, user.id), ...(since ? [gte(prospectServices.createdAt, since)] : []), ...(until ? [lt(prospectServices.createdAt, until)] : []))),
    db.select({ id: prospectActivities.id, title: prospectActivities.title, activityType: prospectActivities.activityType, createdAt: prospectActivities.createdAt })
      .from(prospectActivities).where(and(eq(prospectActivities.ownerUserId, user.id), ...(since ? [gte(prospectActivities.createdAt, since)] : []), ...(until ? [lt(prospectActivities.createdAt, until)] : [])))
      .orderBy(desc(prospectActivities.createdAt)).limit(8),
  ]);
  const p = prospectTotals[0];
  const f = followups[0];
  const reportRange = range === "custom" ? "Custom range" : ({ "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days", year: "This year", all: "All time" } as Record<string,string>)[range];
  return <main className="workspace-shell">
    <header className="workspace-topbar"><Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link><nav><Link className="auth-link" href="/owner/">Owner overview</Link><Link className="auth-link" href="/owner/prospects/">Prospect management</Link><Link className="auth-link" href="/dashboard/">Dashboard</Link></nav></header>
    <section className="workspace-hero"><div><p className="auth-eyebrow">EKHAYA ELEVATE · OWNER INTELLIGENCE</p><h1>Business and website analytics</h1><p>{reportRange}. All figures are based on records belonging to your owner account.</p></div><aside className="workspace-score"><span>TRACKING SITES</span><strong>{sites.length}</strong><small>Registered sites</small></aside></section>
    <section className="workspace-panel"><form className="website-audit-form" method="get"><label>Date range<select name="range" defaultValue={range}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="year">This year</option><option value="all">All time</option><option value="custom">Custom range</option></select></label><label>From<input type="date" name="from" defaultValue={params.from||""}/></label><label>To<input type="date" name="to" defaultValue={params.to||""}/></label><button className="auth-button">Apply date range</button></form></section>
    <section className="workspace-summary-grid"><article className="workspace-panel"><p className="workspace-kicker">PAGE VIEWS</p><h2>{totals[0]?.views ?? 0}</h2><p className="workspace-muted">Recorded consented page views</p></article><article className="workspace-panel"><p className="workspace-kicker">UNIQUE BROWSERS</p><h2>{totals[0]?.visitors ?? 0}</h2><p className="workspace-muted">Pseudonymous visitor identifiers</p></article><article className="workspace-panel"><p className="workspace-kicker">SESSIONS</p><h2>{totals[0]?.sessions ?? 0}</h2><p className="workspace-muted">Browser sessions measured</p></article></section>
    <section className="workspace-panel workspace-section"><p className="workspace-kicker">PROSPECT ACQUISITION</p><h2>Sales pipeline performance</h2><div className="workspace-summary-grid"><article><strong>{p?.total??0}</strong><span>Prospects created in range</span></article><article><strong>{p?.converted??0}</strong><span>Converted prospects</span></article><article><strong>{p?.lost??0}</strong><span>Lost prospects</span></article><article><strong>R{p?.estimatedValue??"0.00"}</strong><span>Estimated active pipeline value, not revenue</span></article><article><strong>R{proposalTotals[0]?.total??"0.00"}</strong><span>Proposed service value</span></article><article><strong>{p?.total ? Math.round((p.converted/p.total)*100) : 0}%</strong><span>Conversion rate of prospects created in this range</span></article><article><strong>{f?.overdue??0}</strong><span>Overdue follow-ups</span></article><article><strong>{f?.upcoming??0}</strong><span>Upcoming follow-ups</span></article></div><h3>Prospects by stage</h3>{stages.length?stages.map(item=><p key={item.stage}>{item.stage.replaceAll("_"," ")} <strong>{item.total}</strong></p>):<p className="workspace-muted">No prospects in this period.</p>}<h3>Lead sources</h3>{leadSources.length?leadSources.map(item=><p key={item.source}>{item.source} <strong>{item.total}</strong></p>):<p className="workspace-muted">No lead-source data in this period.</p>}<h3>Industries</h3>{industries.length?industries.map(item=><p key={item.industry}>{item.industry} <strong>{item.total}</strong></p>):<p className="workspace-muted">No industry data in this period.</p>}<h3>Recent prospect activity</h3>{recentActivities.length?recentActivities.map(item=><p key={item.id}>{item.title} · {item.activityType} · {new Date(item.createdAt).toLocaleString("en-ZA")}</p>):<p className="workspace-muted">No recent prospect activity in this period.</p>}</section>
    <section className="workspace-summary-grid"><article className="workspace-panel"><p className="workspace-kicker">WEBSITE INTELLIGENCE</p><h2>{auditTotals[0]?.total??0}</h2><p>Website audits in selected period</p><p>Average audit score: {auditTotals[0]?.averageScore??0}/100</p></article><article className="workspace-panel"><p className="workspace-kicker">REPORT HISTORY</p><h2>{reportTotals[0]?.total??0}</h2><p>Saved prospect report snapshots in selected period</p></article></section>
    <TrackingSitesManager/>
    <section className="workspace-summary-grid"><article className="workspace-panel"><p className="workspace-kicker">TOP PAGES</p><h2>Most visited pages</h2>{pages.length?pages.map(item=><p key={item.path}>{item.path} <strong>{item.views}</strong></p>):<p className="workspace-muted">No consented page views recorded yet.</p>}</article><article className="workspace-panel"><p className="workspace-kicker">REFERRALS</p><h2>Where visitors came from</h2>{sources.length?sources.map(item=><p key={item.source||"direct"}>{item.source||"Direct / no referrer"} <strong>{item.visits}</strong></p>):<p className="workspace-muted">Referral data will appear after tracking begins.</p>}</article></section>
    <section className="workspace-panel workspace-section"><p className="workspace-kicker">SITE PERFORMANCE</p><h2>Tracked websites</h2>{sites.length?sites.map(site=><article className="tracking-site-card" key={site.id}><div><strong>{site.name}</strong><span>{site.domain} · {site.status}</span></div><p>{site.views} page views · {site.visitors} unique browsers</p></article>):<p className="workspace-muted">Add an authorised website above to begin collecting real analytics.</p>}</section>
    <section className="workspace-panel workspace-section"><p className="workspace-kicker">DAILY ACTIVITY</p><h2>Page views by day</h2>{daily.length?<div className="tracking-daily-list">{daily.map(item=><div key={item.day}><span>{item.day}</span><strong>{item.views}</strong></div>)}</div>:<p className="workspace-muted">Daily activity will appear when tracking events arrive.</p>}</section>
    <p className="workspace-disclaimer">Website analytics are collected only when a site owner installs the tracking script and visitors have granted consent. Prospect pipeline value is estimated opportunity value, not actual revenue. Audit findings do not represent private website traffic.</p>
  </main>;
}
