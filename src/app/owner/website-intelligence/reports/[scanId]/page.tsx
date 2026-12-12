import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { websiteProspects, websiteScans } from "@/db/schema";
import { requireOwner } from "@/lib/owner";

export const dynamic = "force-dynamic";

type Issue = { severity: string; category: string; title: string; detail: string; evidence: string };
type Evidence = {
  scannedAt?: string;
  pagesScanned?: number;
  issues?: Issue[];
  pages?: Array<{ url: string; status: number; title: string | null; metaDescription: string | null; h1Count: number; imagesMissingAlt: number }>;
  signals?: Record<string, unknown>;
};

function isEvidence(value: unknown): Evidence {
  if (!value || typeof value !== "object") return {};
  const raw = value as Record<string, unknown>;
  return {
    scannedAt: typeof raw.scannedAt === "string" ? raw.scannedAt : undefined,
    pagesScanned: typeof raw.pagesScanned === "number" ? raw.pagesScanned : undefined,
    issues: Array.isArray(raw.issues) ? raw.issues.filter((item): item is Issue => !!item && typeof item === "object" && typeof (item as Issue).title === "string") : [],
    pages: Array.isArray(raw.pages) ? raw.pages.filter((item): item is NonNullable<Evidence["pages"]>[number] => !!item && typeof item === "object" && typeof (item as {url?: unknown}).url === "string") : [],
    signals: raw.signals && typeof raw.signals === "object" ? raw.signals as Record<string, unknown> : {},
  };
}

export default async function WebsiteScanReportPage({ params }: { params: Promise<{ scanId: string }> }) {
  await requireOwner();
  const { scanId } = await params;
  const [scan] = await getDb().select().from(websiteScans).where(eq(websiteScans.id, scanId)).limit(1);
  if (!scan) notFound();
  const [prospect] = scan.prospectId
    ? await getDb().select().from(websiteProspects).where(eq(websiteProspects.id, scan.prospectId)).limit(1)
    : [];
  const evidence = isEvidence(scan.evidence);
  const issues = evidence.issues || [];
  const critical = issues.filter((item) => item.severity === "critical").length;
  const important = issues.filter((item) => item.severity === "important").length;
  const minor = issues.filter((item) => item.severity === "minor").length;

  return <main className="auth-shell">
    <article className="auth-card" style={{ width: "100%", maxWidth: 920 }}>
      <nav className="no-print" style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
        <Link className="auth-link" href="/owner/website-intelligence/">← Website Intelligence</Link>
        <button className="auth-button" onClick="window.print()" type="button">Print / Save as PDF</button>
      </nav>
      <p className="auth-eyebrow" style={{ marginTop: 28 }}>EKHAYA ELEVATE · WEBSITE INTELLIGENCE</p>
      <h1>Website visibility audit</h1>
      <h2>{prospect?.businessName || scan.requestedUrl}</h2>
      <p><a href={scan.finalUrl || scan.requestedUrl}>{scan.finalUrl || scan.requestedUrl}</a></p>
      <p className="auth-muted">Generated from a limited public-page technical scan. This is a directional review, not a Google ranking score or a guarantee of search performance.</p>
      <section className="dashboard-status">
        <strong>Technical indicator</strong><span>{scan.score === null ? "Not scored" : scan.score + " / 100"}</span>
        <strong>Pages sampled</strong><span>{evidence.pagesScanned ?? evidence.pages?.length ?? 0}</span>
        <strong>Critical findings</strong><span>{critical}</span>
        <strong>Important findings</strong><span>{important}</span>
        <strong>Minor findings</strong><span>{minor}</span>
        <strong>Scan status</strong><span>{scan.status}</span>
      </section>
      <h2 style={{ marginTop: 28 }}>Findings and evidence</h2>
      {issues.length ? issues.map((item, index) => <section key={index} className="owner-merchant">
        <strong>{item.title}</strong>
        <span>{item.severity.toUpperCase()} · {item.category}</span>
        <p>{item.detail}</p>
        <small>Observed: {item.evidence}</small>
      </section>) : <p className="auth-muted">No findings were stored for this scan. Check scan status and evidence before using this report.</p>}
      <h2 style={{ marginTop: 28 }}>Sampled pages</h2>
      {evidence.pages?.length ? evidence.pages.map((page) => <section key={page.url} className="owner-merchant">
        <strong>{page.title || "Untitled page"}</strong>
        <span>{page.url}</span>
        <span>HTTP {page.status} · H1 headings: {page.h1Count} · Images missing alt text: {page.imagesMissingAlt}</span>
        {page.metaDescription && <p>{page.metaDescription}</p>}
      </section>) : <p className="auth-muted">No page-level evidence available.</p>}
      <footer style={{ marginTop: 32, borderTop: "1px solid #ddd", paddingTop: 16 }}>
        <p className="auth-muted">Prepared by Ekhaya Elevate · The findings reflect only the pages and signals sampled at scan time. Search rankings, traffic, conversions, mobile rendering and Core Web Vitals were not measured by this scanner.</p>
        <small>Scan ID: {scan.id} · {scan.completedAt ? new Date(scan.completedAt).toLocaleString("en-ZA") : "Not completed"}</small>
      </footer>
    </article>
    <style>{`@media print { body { background: white !important; } .auth-shell { padding: 0 !important; } .auth-card { box-shadow: none !important; border: 0 !important; max-width: none !important; } .no-print { display: none !important; } a { color: #111 !important; text-decoration: none !important; } }`}</style>
  </main>;
}
