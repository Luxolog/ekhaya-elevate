import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { prospectReports, websiteProspects } from "@/db/schema";
import { requireOwner } from "@/lib/owner";
import CreateProspectReportButton from "@/components/create-prospect-report-button";

export const dynamic = "force-dynamic";
export default async function ProspectReportHistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwner();
  const { id } = await params;
  const db = getDb();
  const prospect = await db.select({ id: websiteProspects.id, name: websiteProspects.name })
    .from(websiteProspects).where(and(eq(websiteProspects.id, id), eq(websiteProspects.ownerUserId, user.id), isNull(websiteProspects.archivedAt))).limit(1);
  if (!prospect.length) notFound();
  const reports = await db.select({ id: prospectReports.id, version: prospectReports.version, title: prospectReports.title, auditId: prospectReports.auditId, createdAt: prospectReports.createdAt })
    .from(prospectReports).where(and(eq(prospectReports.prospectId, id), eq(prospectReports.ownerUserId, user.id)))
    .orderBy(desc(prospectReports.version));
  return <main className="workspace-shell"><header className="workspace-topbar"><Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link><nav><Link className="auth-link" href="/owner/prospects/">Back to prospects</Link></nav></header><section className="workspace-panel"><p className="auth-eyebrow">EKHAYA ELEVATE · REPORT ARCHIVE</p><h1>Report history</h1><h2>{prospect[0].name}</h2><p className="workspace-muted">Each saved report preserves prospect details, website audit evidence, any available mobile/desktop performance snapshot and proposed services captured at generation time.</p><CreateProspectReportButton prospectId={id}/>{reports.length ? reports.map(report => <article className="tracking-site-card" key={report.id}><div><strong>{report.title}</strong><p>Version {report.version} · {new Date(report.createdAt).toLocaleString("en-ZA")} · Audit: {report.auditId ? report.auditId.slice(0,8) : "No audit attached"}</p></div><Link className="auth-link" href={"/owner/prospects/"+id+"/reports/"+report.id+"/"}>Open saved report</Link></article>) : <p className="workspace-muted">No saved report snapshots yet. Generate the first report to begin the history.</p>}</section></main>;
}
