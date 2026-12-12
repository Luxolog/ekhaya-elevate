import Link from "next/link";
import { desc } from "drizzle-orm";
import { requireOwner } from "@/lib/owner";
import { getDb } from "@/db";
import { websiteProspects, websiteScans } from "@/db/schema";
import WebsiteScanForm from "./website-scan-form";

export const dynamic = "force-dynamic";

export default async function WebsiteIntelligencePage() {
  await requireOwner();
  const prospects = await getDb().select().from(websiteProspects).orderBy(desc(websiteProspects.createdAt)).limit(100);
  const scans = await getDb().select({
    id: websiteScans.id, prospectId: websiteScans.prospectId, requestedUrl: websiteScans.requestedUrl,
    status: websiteScans.status, score: websiteScans.score, summary: websiteScans.summary,
    createdAt: websiteScans.createdAt,
  }).from(websiteScans).orderBy(desc(websiteScans.createdAt)).limit(100);
  const prospectNames = new Map(prospects.map((item) => [item.id, item.businessName || item.websiteUrl]));
  return <main className="auth-shell">
    <section className="auth-card auth-dashboard" style={{ width: "100%", maxWidth: 1040 }}>
      <header style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
        <nav style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          <Link className="auth-link" href="/owner/">Owner administration</Link>
          <Link className="auth-link" href="/dashboard/">Merchant dashboard</Link>
        </nav>
      </header>
      <p className="auth-eyebrow" style={{ marginTop: 28 }}>EKHAYA ELEVATE · OWNER WORKSPACE</p>
      <h1>Website Intelligence</h1>
      <p className="auth-muted">Discover businesses with website visibility gaps, retain evidence from each scan and prepare a professional improvement conversation.</p>
      <div className="dashboard-status">
        <strong>Prospects saved</strong><span>{prospects.length}</span>
        <strong>Scans recorded</strong><span>{scans.length}</span>
        <strong>Completed scans</strong><span>{scans.filter((scan) => scan.status === "completed").length}</span>
      </div>
      <WebsiteScanForm />
      <section style={{ marginTop: 28 }}>
        <h2>Recent prospects</h2>
        {prospects.length ? prospects.map((prospect) => <article key={prospect.id} className="owner-merchant">
          <strong>{prospect.businessName || prospect.websiteUrl}</strong>
          <span>{prospect.websiteUrl}</span>
          <span>Status: {prospect.status.replaceAll("_", " ")}</span>
          {prospect.email && <span>{prospect.email}</span>}
        </article>) : <p className="auth-muted">No prospects have been saved yet.</p>}
      </section>
      <section style={{ marginTop: 28 }}>
        <h2>Scan history</h2>
        {scans.length ? scans.map((scan) => <article key={scan.id} className="owner-merchant">
          <strong>{prospectNames.get(scan.prospectId || "") || scan.requestedUrl}</strong>
          <span>{scan.requestedUrl}</span>
          <span>Status: {scan.status} · Score: {scan.score === null ? "—" : scan.score + "/100"}</span>
          <small>{new Date(scan.createdAt).toLocaleString("en-ZA")}</small>
          {scan.summary && <p>{scan.summary}</p>}
          {scan.status === "completed" && <Link className="auth-link" href={"/owner/website-intelligence/reports/" + scan.id + "/"}>Open printable audit report →</Link>}
        </article>) : <p className="auth-muted">No scans recorded yet.</p>}
      </section>
    </section>
  </main>;
}
