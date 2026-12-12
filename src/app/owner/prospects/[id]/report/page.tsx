import Link from "next/link";
import { and,desc,eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { prospectAudits,prospectServices,websiteAudits,websiteProspects } from "@/db/schema";
import { requireOwner } from "@/lib/owner";
import PrintReportButton from "@/components/print-report-button";
export const dynamic="force-dynamic";
type Finding={category?:string;severity?:string;title?:string;detail?:string};
type PageEvidence={url?:string;status?:number;title?:string|null;description?:string|null;h1Count?:number;h2Count?:number;imageCount?:number;imagesMissingAlt?:number;internalLinks?:number;externalLinks?:number};
export default async function ProspectReportPage({params}:{params:Promise<{id:string}>}){
 const user=await requireOwner();const {id}=await params;const db=getDb();
 const prospects=await db.select().from(websiteProspects).where(and(eq(websiteProspects.id,id),eq(websiteProspects.ownerUserId,user.id))).limit(1);
 if(!prospects.length)notFound();const prospect=prospects[0];
 const [linked,services]=await Promise.all([
  db.select({audit:websiteAudits}).from(prospectAudits).innerJoin(websiteAudits,eq(websiteAudits.id,prospectAudits.auditId)).where(and(eq(prospectAudits.prospectId,id),eq(prospectAudits.ownerUserId,user.id),eq(websiteAudits.ownerUserId,user.id))).orderBy(desc(websiteAudits.createdAt)).limit(1),
  db.select().from(prospectServices).where(and(eq(prospectServices.prospectId,id),eq(prospectServices.ownerUserId,user.id))).orderBy(desc(prospectServices.createdAt)),
 ]);
 const audit=linked[0]?.audit;const result=(audit?.result||{}) as Record<string,unknown>;
 const findings=Array.isArray(result.findings)?result.findings as Finding[]:[];
 const pages=Array.isArray(result.pages)?result.pages as PageEvidence[]:[];
 const title=typeof result.title==="string"?result.title:null;
 const description=typeof result.description==="string"?result.description:null;
 const scannedAt=typeof result.scannedAt==="string"?result.scannedAt:(audit?.createdAt.toISOString()||"");
 return <main className="workspace-shell prospect-report">
  <header className="workspace-topbar no-print"><Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link><nav><Link className="auth-link" href="/owner/prospects/">Back to prospects</Link><PrintReportButton/></nav></header>
  <article className="workspace-panel report-sheet">
   <p className="auth-eyebrow">THE EKHAYA ELEVATE DIGITAL GROWTH REVIEW</p><h1>Website Opportunity Report</h1>
   <h2>{prospect.name}</h2><p>{prospect.websiteUrl||"Website not supplied"}</p>
   <p className="workspace-muted">Report reference: ELEVATE-{prospect.id.slice(0,8).toUpperCase()} · Prepared {new Date().toLocaleDateString("en-ZA")}</p>
   <hr/><h2>Executive summary</h2>
   {audit?<><div className="workspace-summary-grid"><article><strong>{audit.score}/100</strong><span>Website assessment score</span></article><article><strong>HTTP {audit.httpStatus??"—"}</strong><span>Homepage response status</span></article><article><strong>{pages.length||Number(result.pagesScanned)||1}</strong><span>Pages inspected</span></article></div><p>{title?"The inspected website title is “"+title+"”.":"No page title was detected in the saved audit."} {findings.length} improvement finding(s) were recorded in this snapshot.</p>{description?<p>{description}</p>:<p>A meta description was not detected in the saved homepage evidence.</p>}</>:<p>No saved website audit is linked to this prospect. This report contains prospect information only and does not make website performance claims.</p>}
   <h2>Website evidence</h2>
   {audit?<><p><strong>Snapshot date:</strong> {new Date(scannedAt||audit.createdAt.toISOString()).toLocaleString("en-ZA")}</p><p><strong>Requested URL:</strong> {String(result.requestedUrl||audit.websiteUrl)}</p><p><strong>Final URL:</strong> {String(result.finalUrl||audit.finalUrl||"Not recorded")}</p><p><strong>Response duration:</strong> {audit.responseTimeMs??"Unavailable"} ms (server response time only; not Core Web Vitals).</p>
   <h3>Page-by-page observations</h3>{pages.map((p,i)=><section className="tracking-site-card" key={p.url||i}><strong>{p.title||p.url||"Page "+(i+1)}</strong><p>{p.url}</p><p>HTTP {p.status??"Unavailable"} · H1 {p.h1Count??"—"} · H2 {p.h2Count??"—"} · Images {p.imageCount??"—"} · Missing alt {p.imagesMissingAlt??"—"} · Internal links {p.internalLinks??"—"} · External links {p.externalLinks??"—"}</p></section>)}
   <h3>Prioritised findings</h3>{findings.length?findings.map((f,i)=><section className="tracking-site-card" key={i}><strong>{f.title||"Website finding"}</strong><p>{f.category||"General"} · {f.severity||"Unclassified"}</p><p>{f.detail||"No further detail was saved."}</p></section>):<p>No findings were saved in this audit snapshot.</p>}
   <h3>Technical signals</h3><p>Robots.txt: {String(result.robotsTxt||"Unavailable")} · Sitemap: {String(result.sitemap||"Unavailable")} · HTTPS: {String(result.https??"Unavailable")} · Viewport detected: {String(result.viewport??"Unavailable")}</p>
   </>:<p>Audit evidence is unavailable for this prospect.</p>}
   <h2>Proposed Ekhaya Elevate services</h2>
   {services.length?services.map(s=><section className="tracking-site-card" key={s.id}><strong>{s.serviceName}</strong><p>{s.description||"Scope to be confirmed"} · {s.proposedPrice?s.currency+" "+s.proposedPrice:"Price to be confirmed"} · {s.status}</p></section>):<p>No services have been proposed yet.</p>}
   <h2>Recommendations and next steps</h2>
   <ol><li>Review the observed findings with the business owner.</li><li>Confirm the business's priorities and desired outcomes.</li><li>Agree scope, deliverables, timing and pricing before starting work.</li></ol>
   <h2>Evidence classifications and limitations</h2>
   <p><strong>Observed:</strong> values directly present in the saved public website audit snapshot.</p>
   <p><strong>Measured:</strong> only measurements explicitly reported by the scanner, such as server response duration.</p>
   <p><strong>Inferred:</strong> suggested opportunities based on the observed findings; these are recommendations, not verified business outcomes.</p>
   <p><strong>Unavailable:</strong> private visitor traffic, revenue, conversion rates, Google rankings, Search Console data and Core Web Vitals were not measured by this public audit.</p>
   <p className="workspace-disclaimer">Prepared by Ekhaya Elevate. This report reflects the saved audit evidence and prospect information available on the report date. It is not a guarantee of search ranking, traffic, leads or revenue.</p>
  </article>
 </main>;
}
