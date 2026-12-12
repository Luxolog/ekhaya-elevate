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
  const services = Array.isArray(snapshot.services) ? snapshot.services.map(asObject) : [];
  const findings = Array.isArray(result.findings) ? result.findings.map(asObject) : [];
  const pages = Array.isArray(result.pages) ? result.pages.map(asObject) : [];
  return <main className="workspace-shell prospect-report"><header className="workspace-topbar no-print"><Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link><nav><Link className="auth-link" href={"/owner/prospects/"+id+"/reports/"}>Back to report history</Link><PrintReportButton/></nav></header><article className="workspace-panel report-sheet"><p className="auth-eyebrow">THE EKHAYA ELEVATE DIGITAL GROWTH REVIEW</p><h1>{report.title}</h1><h2>{asText(prospect.name)}</h2><p>{asText(prospect.websiteUrl, "Website not supplied")}</p><p className="workspace-muted">Saved report version {report.version} · Generated {new Date(report.createdAt).toLocaleString("en-ZA")} · Snapshot ID {report.id}</p><hr/><h2>Executive summary</h2>{audit.id ? <><div className="workspace-summary-grid"><article><strong>{String(audit.score ?? "—")}/100</strong><span>Website assessment score</span></article><article><strong>HTTP {String(audit.httpStatus ?? "—")}</strong><span>Homepage response status</span></article><article><strong>{pages.length || Number(result.pagesScanned || 0) || 1}</strong><span>Pages inspected</span></article></div><p>{findings.length} improvement finding(s) were recorded in the saved audit snapshot.</p><p><strong>Audit snapshot:</strong> {String(audit.id)} · {audit.createdAt ? new Date(String(audit.createdAt)).toLocaleString("en-ZA") : "Date unavailable"}</p><p><strong>Response duration:</strong> {String(audit.responseTimeMs ?? "Unavailable")} ms (server response time only; not Core Web Vitals).</p></> : <p>No audit was linked when this report was generated. No website performance claims are made.</p>}<h2>Saved website findings</h2>{findings.length ? findings.map((finding,i)=><section className="tracking-site-card" key={i}><strong>{asText(finding.title, "Website finding")}</strong><p>{asText(finding.category, "General")} · {asText(finding.severity, "Unclassified")}</p><p>{asText(finding.detail, "No further detail was saved.")}</p></section>) : <p>No findings were saved in this report snapshot.</p>}<h2>Page evidence</h2>{pages.length ? pages.map((page,i)=><section className="tracking-site-card" key={i}><strong>{asText(page.title, asText(page.url, "Page "+(i+1)))}</strong><p>{asText(page.url)}</p><p>HTTP {String(page.status ?? "Unavailable")} · H1 {String(page.h1Count ?? "—")} · H2 {String(page.h2Count ?? "—")} · Images {String(page.imageCount ?? "—")} · Missing alt {String(page.imagesMissingAlt ?? "—")}</p></section>) : <p>No page-level evidence was captured.</p>}<h2>Proposed Ekhaya Elevate services</h2>{services.length ? services.map((service,i)=><section className="tracking-site-card" key={i}><strong>{asText(service.serviceName)}</strong><p>{asText(service.description, "Scope to be confirmed")} · {service.proposedPrice ? asText(service.currency, "ZAR")+" "+String(service.proposedPrice) : "Price to be confirmed"} · {asText(service.status)}</p></section>) : <p>No services were proposed when this report was generated.</p>}<h2>Recommendations and next steps</h2><ol><li>Review the recorded findings with the business owner.</li><li>Confirm priorities and desired outcomes.</li><li>Agree scope, deliverables, timing and pricing before starting work.</li></ol><h2>Evidence classifications and limitations</h2><p><strong>Observed:</strong> values directly present in the saved public website audit snapshot.</p><p><strong>Measured:</strong> only measurements explicitly reported by the scanner.</p><p><strong>Inferred:</strong> suggested opportunities based on observed findings, not verified business outcomes.</p><p><strong>Unavailable:</strong> private visitor traffic, revenue, conversion rates, Google rankings, Search Console data and Core Web Vitals unless separately measured.</p><p className="workspace-disclaimer">This is an immutable saved report snapshot. Later prospect, audit or proposal changes do not alter this report. Browser printing is available through the Print control; use the browser&apos;s Save as PDF option to create a local PDF.</p></article></main>;
}
