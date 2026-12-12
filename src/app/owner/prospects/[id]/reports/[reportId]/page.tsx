import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { prospectReports } from "@/db/schema";
import { requireOwner } from "@/lib/owner";
import PrintReportButton from "@/components/print-report-button";

export const dynamic = "force-dynamic";
type Obj = Record<string, unknown>;
const asObject = (value: unknown): Obj => value && typeof value === "object" && !Array.isArray(value) ? value as Obj : {};
const asText = (value: unknown, fallback = "Not recorded") => typeof value === "string" && value ? value : fallback;
const asList = (value: unknown): Obj[] => Array.isArray(value) ? value.map(asObject) : [];
const metricText = (device: Obj, key: string) => asText(asObject(device[key]).displayValue, "Unavailable");
function DeviceCard({ title, device }: { title: string; device: Obj }) {
  const score = typeof device.performanceScore === "number" ? device.performanceScore + "/100" : "Unavailable";
  const opportunities = asList(device.opportunities);
  return <section className="tracking-site-card">
    <h3>{title} · Lighthouse {score}</h3>
    <div className="workspace-summary-grid">
      <article><strong>{metricText(device,"largestContentfulPaint")}</strong><span>Lab LCP</span></article>
      <article><strong>{metricText(device,"cumulativeLayoutShift")}</strong><span>Lab CLS</span></article>
      <article><strong>{metricText(device,"totalBlockingTime")}</strong><span>Total blocking time</span></article>
      <article><strong>{metricText(device,"firstContentfulPaint")}</strong><span>First contentful paint</span></article>
      <article><strong>{metricText(device,"fieldLargestContentfulPaint")}</strong><span>Field LCP</span></article>
      <article><strong>{metricText(device,"fieldCumulativeLayoutShift")}</strong><span>Field CLS</span></article>
      <article><strong>{metricText(device,"interactionToNextPaint")}</strong><span>Field INP</span></article>
    </div>
    <p className="workspace-muted">Field data level: {asText(device.fieldDataLevel,"Unavailable")}. Field metrics are not estimated when source data is absent.</p>
    <h4>Recommended improvements</h4>
    {opportunities.length ? opportunities.map((item,index)=><article className="tracking-site-card" key={index}>
      <strong>{asText(item.title,"Performance opportunity")}</strong>
      <p>{asText(item.description,"No further description supplied.")}</p>
      <p className="workspace-muted">{asText(item.savings,"Potential savings not quantified")}</p>
    </article>) : <p>No scored opportunities were returned for this device.</p>}
  </section>;
}
export default async function SavedProspectReportPage({ params }: { params: Promise<{ id: string; reportId: string }> }) {
  const user = await requireOwner();
  const { id, reportId } = await params;
  const rows = await getDb().select().from(prospectReports)
    .where(and(eq(prospectReports.id, reportId), eq(prospectReports.prospectId, id), eq(prospectReports.ownerUserId, user.id))).limit(1);
  if (!rows.length) notFound();
  const report = rows[0];
  const snapshot = asObject(report.snapshot);
  const prospect = asObject(snapshot.prospect);
  const audit = asObject(snapshot.audit);
  const result = asObject(audit.result);
  const performance = asObject(snapshot.performance);
  const performanceResult = asObject(performance.result);
  const hasPerformance = !!performance.id && !!performanceResult.mobile && !!performanceResult.desktop;
  const mobile = asObject(performanceResult.mobile);
  const desktop = asObject(performanceResult.desktop);
  const services = asList(snapshot.services);
  const findings = asList(result.findings);
  const pages = asList(result.pages);
  const name = asText(prospect.name,"Prospective client");
  const website = asText(prospect.websiteUrl,"Website not supplied");
  return <main className="workspace-shell prospect-report">
    <header className="workspace-topbar no-print">
      <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
      <nav><Link className="auth-link" href={"/owner/prospects/"+id+"/reports/"}>Back to report history</Link><PrintReportButton/></nav>
    </header>
    <article className="workspace-panel report-sheet">
      <p className="auth-eyebrow">THE EKHAYA ELEVATE DIGITAL GROWTH REVIEW</p>
      <h1>{report.title}</h1>
      <h2>{name}</h2>
      <p>{website}</p>
      <p className="workspace-muted">Report version {report.version} · Generated {new Date(report.createdAt).toLocaleString("en-ZA")} · Reference {report.id}</p>
      <hr/>
      <h2>Executive summary</h2>
      {audit.id ? <>
        <div className="workspace-summary-grid">
          <article><strong>{String(audit.score ?? "—")}/100</strong><span>Website health assessment</span></article>
          <article><strong>HTTP {String(audit.httpStatus ?? "—")}</strong><span>Homepage response</span></article>
          <article><strong>{pages.length || Number(result.pagesScanned || 0) || 1}</strong><span>Pages inspected</span></article>
          {hasPerformance ? <>
            <article><strong>{typeof mobile.performanceScore === "number" ? mobile.performanceScore+"/100" : "Unavailable"}</strong><span>Mobile Lighthouse</span></article>
            <article><strong>{typeof desktop.performanceScore === "number" ? desktop.performanceScore+"/100" : "Unavailable"}</strong><span>Desktop Lighthouse</span></article>
          </> : null}
        </div>
        <p>{findings.length} website improvement finding(s) were recorded in the saved audit.</p>
        <p><strong>Audit captured:</strong> {audit.createdAt ? new Date(String(audit.createdAt)).toLocaleString("en-ZA") : "Date unavailable"}</p>
        <p><strong>Audit duration:</strong> {String(audit.responseTimeMs ?? "Unavailable")} ms (server-side scan duration; not Core Web Vitals).</p>
      </> : <p>No website audit was linked when this report was generated. No website-health claims are made.</p>}
      {hasPerformance ? <>
        <h2>Website performance · mobile and desktop</h2>
        <p className="workspace-muted">Provider: {asText(performanceResult.provider,"Google PageSpeed Insights / Lighthouse")} · Captured {performance.createdAt ? new Date(String(performance.createdAt)).toLocaleString("en-ZA") : "Date unavailable"}</p>
        <DeviceCard title="Mobile" device={mobile}/>
        <DeviceCard title="Desktop" device={desktop}/>
        <p className="workspace-muted">Lighthouse results are controlled lab simulations. Field LCP, CLS and INP are shown only when a real-world field sample was supplied by the provider. Field data may be page-level or origin-level; unavailable values are not inferred.</p>
      </> : <section><h2>Website performance</h2><p>No mobile/desktop performance snapshot was saved for this report version. Run performance tests and generate a new report to include them.</p></section>}
      <h2>Priority website findings</h2>
      {findings.length ? findings.map((finding,index)=><section className="tracking-site-card" key={index}>
        <strong>{asText(finding.title,"Website finding")}</strong>
        <p>{asText(finding.category,"General")} · {asText(finding.severity,"Unclassified")}</p>
        <p>{asText(finding.detail,"No further detail was saved.")}</p>
      </section>) : <p>No findings were saved in this report snapshot.</p>}
      <h2>Pages inspected</h2>
      {pages.length ? pages.map((page,index)=><section className="tracking-site-card" key={index}>
        <strong>{asText(page.title,asText(page.url,"Page "+(index+1)))}</strong>
        <p>{asText(page.url)}</p>
        <p>HTTP {String(page.status ?? "Unavailable")} · H1 {String(page.h1Count ?? "—")} · H2 {String(page.h2Count ?? "—")} · Images {String(page.imageCount ?? "—")} · Missing alt attributes {String(page.imagesMissingAlt ?? "—")}</p>
      </section>) : <p>No page-level evidence was captured.</p>}
      <h2>Recommended Ekhaya Elevate services</h2>
      {services.length ? services.map((service,index)=><section className="tracking-site-card" key={index}>
        <strong>{asText(service.serviceName)}</strong>
        <p>{asText(service.description,"Scope to be confirmed")}</p>
        <p>{service.proposedPrice ? asText(service.currency,"ZAR")+" "+String(service.proposedPrice) : "Price to be confirmed"} · {asText(service.status)}</p>
      </section>) : <p>Service recommendations have not yet been added to this prospect.</p>}
      <h2>Proposed next steps</h2>
      <ol>
        <li>Review the observed website and performance findings with the business owner.</li>
        <li>Confirm which improvements matter most to the business.</li>
        <li>Agree a written scope, deliverables, timeline and price before work begins.</li>
      </ol>
      <h2>Evidence and limitations</h2>
      <p><strong>Observed:</strong> information directly captured in the saved public website audit.</p>
      <p><strong>Lab-measured:</strong> Lighthouse metrics produced in controlled mobile or desktop test runs.</p>
      <p><strong>Field-measured:</strong> real-user metrics only where the provider returned a sufficient field-data sample.</p>
      <p><strong>Not measured:</strong> private visitor traffic, revenue, conversion rates, search rankings or business outcomes. This report does not claim access to those records.</p>
      <p className="workspace-disclaimer">This is an immutable report snapshot. Changes made after generation do not alter this version. Use the Print control and your browser&apos;s Save as PDF option to create a client-ready PDF copy.</p>
    </article>
  </main>;
}
