"use client";

import { useEffect, useState } from "react";

type Audit = {
  id: string; prospectName: string | null; websiteUrl: string; score: number;
  httpStatus: number | null; responseTimeMs: number | null; createdAt: string;
};
type Finding = { category: string; severity: "high" | "medium" | "low"; title: string; detail: string };
type Detail = {
  id: string; requestedUrl: string; finalUrl: string; scannedAt: string; httpStatus: number;
  responseTimeMs: number; score: number; title: string | null; description: string | null;
  robotsTxt: string; sitemap: string; internalLinks: number; externalLinks: number;
  imageCount: number; imagesMissingAlt: number; findings: Finding[];
  pagesScanned: number;
  pages: { url: string; status: number; title: string | null; description: string | null; h1Count: number; h2Count: number; imageCount: number; imagesMissingAlt: number; internalLinks: number; externalLinks: number }[];
};

export default function WebsiteIntelligenceManager() {
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [prospectName, setProspectName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [audits, setAudits] = useState<Audit[]>([]);
  const [selected, setSelected] = useState<Detail | null>(null);

  async function refresh() {
    const response = await fetch("/elevate/api/owner/website-audits", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setAudits(data.audits || []);
  }
  useEffect(() => { void refresh(); }, []);

  async function runAudit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError(""); setSelected(null);
    try {
      const response = await fetch("/elevate/api/owner/website-audits", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ websiteUrl, prospectName }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The website audit could not be completed.");
      setSelected(data.audit);
      setWebsiteUrl("");
      setProspectName("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The website audit could not be completed.");
    } finally { setLoading(false); }
  }

  return <div className="workspace-section">
    <section className="workspace-panel">
      <p className="workspace-kicker">PUBLIC WEBSITE ASSESSMENT</p>
      <h2>Audit a prospect website</h2>
      <p className="workspace-muted">Enter a public website to inspect its homepage health, SEO foundations, accessibility signals, indexability and security headers. This does not measure private visitor traffic.</p>
      <form onSubmit={runAudit} className="website-audit-form">
        <label>Website URL<input type="url" required value={websiteUrl} onChange={e=>setWebsiteUrl(e.target.value)} placeholder="https://example.co.za" /></label>
        <label>Prospect or business name (optional)<input value={prospectName} maxLength={180} onChange={e=>setProspectName(e.target.value)} placeholder="Business name" /></label>
        <button className="auth-button" disabled={loading}>{loading ? "Scanning public website…" : "Run website audit"}</button>
      </form>
      {error ? <p role="alert" className="workspace-error">{error}</p> : null}
      <p className="workspace-muted">Safety limits: public addresses only, redirects revalidated, 8-second request timeout, 1 MB response cap, maximum 3 redirects and 5 scans per hour.</p>
    </section>
    {selected ? <section className="workspace-panel">
      <div className="workspace-score"><span>WEBSITE HEALTH SCORE</span><strong>{selected.score}/100</strong><small>Evidence-based homepage assessment</small></div>
      <h2>{selected.finalUrl}</h2>
      <p>{selected.title || "No page title detected"}</p>
      <p className="workspace-muted">{selected.description || "No meta description detected"}</p>
      <div className="workspace-summary-grid">
        <article><strong>HTTP {selected.httpStatus}</strong><span>Response status</span></article>
        <article><strong>{selected.responseTimeMs} ms</strong><span>Server response duration (not Core Web Vitals)</span></article>
        <article><strong>{selected.internalLinks}</strong><span>Internal links</span></article>
        <article><strong>{selected.externalLinks}</strong><span>External links</span></article>
        <article><strong>{selected.imagesMissingAlt}/{selected.imageCount}</strong><span>Images missing alt</span></article>
        <article><strong>{selected.robotsTxt} / {selected.sitemap}</strong><span>Robots / sitemap</span></article>
      </div>
      <h3>Pages inspected ({selected.pagesScanned}/5)</h3>\n      <p className="workspace-muted">Only same-origin HTML pages are included. Each page is fetched with the public-address and redirect safety checks.</p>\n      {selected.pages?.map((page,i)=><article className="tracking-site-card" key={page.url}>\n        <div><strong>{i + 1}. {page.title || "Untitled page"}</strong><span>HTTP {page.status}</span></div>\n        <p>{page.url}</p>\n        <p className="workspace-muted">{page.h1Count} H1 · {page.h2Count} H2 · {page.imageCount} images ({page.imagesMissingAlt} missing alt) · {page.internalLinks} internal links · {page.externalLinks} external links</p>\n      </article>)}\n      <h3>Prioritised findings</h3>
      {selected.findings.length ? selected.findings.map((finding,i)=><article className="tracking-site-card" key={i}>
        <div><strong>{finding.title}</strong><span>{finding.category} · {finding.severity.toUpperCase()}</span></div><p>{finding.detail}</p>
      </article>) : <p>No issues were detected by the checks included in this scan.</p>}
    </section> : null}
    <section className="workspace-panel">
      <p className="workspace-kicker">AUDIT HISTORY</p><h2>Recent prospect audits</h2>
      {audits.length ? audits.map(audit=><article className="tracking-site-card" key={audit.id}>
        <div><strong>{audit.prospectName || audit.websiteUrl}</strong><span>{audit.websiteUrl}</span></div>
        <p><strong>{audit.score}/100</strong> · HTTP {audit.httpStatus ?? "—"} · {audit.responseTimeMs ?? "—"} ms · {new Date(audit.createdAt).toLocaleString("en-ZA")}</p>
      </article>) : <p className="workspace-muted">No website audits have been saved yet.</p>}
    </section>
  </div>;
}
