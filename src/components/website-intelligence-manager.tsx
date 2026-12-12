"use client";

import { useEffect, useState } from "react";

type Audit = {
  id: string; prospectName: string | null; websiteUrl: string; score: number;
  httpStatus: number | null; responseTimeMs: number | null; createdAt: string;
};
type Finding = { category: string; severity: "high" | "medium" | "low"; title: string; detail: string };
type Metric = { value: number | null; displayValue: string | null; category: string; source: "field" | "lab" };
type DevicePerformance = {
  strategy: "mobile" | "desktop"; performanceScore: number | null;
  firstContentfulPaint: Metric; largestContentfulPaint: Metric;
  cumulativeLayoutShift: Metric; interactionToNextPaint: Metric;
  fieldLargestContentfulPaint: Metric; fieldCumulativeLayoutShift: Metric;
  totalBlockingTime: Metric; speedIndex: Metric;
  fieldDataAvailable: boolean; fieldDataLevel: string; reportUrl: string | null; fetchTime: string | null;
  opportunities: { title: string; description: string; savings: string | null }[];
};
type PerformanceResult = {
  provider: string; websiteUrl: string; scannedAt: string;
  mobile: DevicePerformance; desktop: DevicePerformance; notes: string[];
};
type PerformanceSnapshot = { id: string; createdAt: string; result: PerformanceResult };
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
  const [historyLoading, setHistoryLoading] = useState("");
  const [error, setError] = useState("");
  const [audits, setAudits] = useState<Audit[]>([]);
  const [selected, setSelected] = useState<Detail | null>(null);
  const [performance, setPerformance] = useState<PerformanceSnapshot | null>(null);
  const [performanceLoading, setPerformanceLoading] = useState(false);

  async function refresh() {
    const response = await fetch("/elevate/api/owner/website-audits", { cache: "no-store" });
    if (!response.ok) throw new Error("Audit history could not be loaded.");
    const data = await response.json();
    setAudits(data.audits || []);
  }
  useEffect(() => { void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : "Audit history could not be loaded.")); }, []);

  async function openAudit(id: string) {
    setHistoryLoading(id);
    setError("");
    try {
      const response = await fetch("/elevate/api/owner/website-audits?id=" + encodeURIComponent(id), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Saved audit could not be opened.");
      setSelected({ id: data.audit.id, ...data.audit.result });
      setPerformance(null);
      const perfResponse = await fetch("/elevate/api/owner/website-performance?auditId=" + encodeURIComponent(id), { cache: "no-store" });
      if (perfResponse.ok) {
        const perfData = await perfResponse.json();
        setPerformance(perfData.performance || null);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Saved audit could not be opened.");
    } finally { setHistoryLoading(""); }
  }

  async function runPerformance() {
    if (!selected) return;
    setPerformanceLoading(true); setError("");
    try {
      const response = await fetch("/elevate/api/owner/website-performance", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auditId: selected.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Performance analysis could not be completed.");
      setPerformance(data.performance);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Performance analysis could not be completed.");
    } finally { setPerformanceLoading(false); }
  }

  async function runAudit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError(""); setSelected(null); setPerformance(null);
    try {
      const response = await fetch("/elevate/api/owner/website-audits", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ websiteUrl, prospectName }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The website audit could not be completed.");
      setSelected(data.audit);
      setWebsiteUrl(""); setProspectName("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The website audit could not be completed.");
    } finally { setLoading(false); }
  }

  return <div className="workspace-section">
    <section className="workspace-panel">
      <p className="workspace-kicker">PUBLIC WEBSITE ASSESSMENT</p>
      <h2>Audit a prospect website</h2>
      <p className="workspace-muted">Enter a public website to inspect up to five same-origin pages for website health, SEO foundations, accessibility signals, indexability and security headers. This does not measure private visitor traffic.</p>
      <form onSubmit={runAudit} className="website-audit-form">
        <label>Website URL<input type="url" required value={websiteUrl} onChange={e=>setWebsiteUrl(e.target.value)} placeholder="https://example.co.za" /></label>
        <label>Prospect or business name (optional)<input value={prospectName} maxLength={180} onChange={e=>setProspectName(e.target.value)} placeholder="Business name" /></label>
        <button className="auth-button" disabled={loading}>{loading ? "Scanning public website…" : "Run website audit"}</button>
      </form>
      {error ? <p role="alert" className="workspace-error">{error}</p> : null}
      <p className="workspace-muted">Safety limits: public addresses only, redirects revalidated, 8-second request timeout, 1 MB response cap, maximum 3 redirects and 5 scans per hour.</p>
    </section>
    {selected ? <section className="workspace-panel">
      <div className="workspace-score"><span>WEBSITE HEALTH SCORE</span><strong>{selected.score}/100</strong><small>Evidence-based website assessment</small></div>
      <h2>{selected.finalUrl}</h2>
      <p>{selected.title || "No page title detected"}</p>
      <p className="workspace-muted">{selected.description || "No meta description detected"}</p>
      <div className="workspace-summary-grid">
        <article><strong>HTTP {selected.httpStatus}</strong><span>Response status</span></article>
        <article><strong>{selected.responseTimeMs} ms</strong><span>Total audit duration (not Core Web Vitals)</span></article>
        <article><strong>{selected.internalLinks}</strong><span>Homepage internal links</span></article>
        <article><strong>{selected.externalLinks}</strong><span>Homepage external links</span></article>
        <article><strong>{selected.imagesMissingAlt}/{selected.imageCount}</strong><span>Homepage images without alt attribute</span></article>
        <article><strong>{selected.robotsTxt} / {selected.sitemap}</strong><span>Robots / sitemap</span></article>
      </div>
      <div className="workspace-panel">
        <p className="workspace-kicker">WI-2 · PERFORMANCE INTELLIGENCE</p>
        <h3>Mobile and desktop performance</h3>
        <p className="workspace-muted">Run Google&apos;s Lighthouse tests for this saved website audit. Each run can take up to 90 seconds per device. Limit: 3 performance runs per hour.</p>
        <button type="button" className="auth-button" disabled={performanceLoading} onClick={() => void runPerformance()}>
          {performanceLoading ? "Testing mobile and desktop…" : performance ? "Run performance tests again" : "Run performance tests"}
        </button>
        {performance ? <div>
          <p className="workspace-muted">Provider: {performance.result.provider} · Saved {new Date(performance.createdAt).toLocaleString("en-ZA")}</p>
          <div className="workspace-summary-grid">
            {(["mobile","desktop"] as const).map(device => {
              const result = performance.result[device];
              return <article key={device}>
                <strong>{result.performanceScore === null ? "Unavailable" : result.performanceScore + "/100"}</strong>
                <span>{device === "mobile" ? "Mobile" : "Desktop"} Lighthouse performance score</span>
                <p className="workspace-muted">LCP {result.largestContentfulPaint.displayValue || "Unavailable"} · CLS {result.cumulativeLayoutShift.displayValue || "Unavailable"} · TBT {result.totalBlockingTime.displayValue || "Unavailable"}</p>
                <p className="workspace-muted">Field Core Web Vitals ({result.fieldDataLevel}): LCP {result.fieldLargestContentfulPaint.displayValue || "Unavailable"} · CLS {result.fieldCumulativeLayoutShift.displayValue || "Unavailable"} · INP {result.interactionToNextPaint.displayValue || "Unavailable"}</p>
              </article>;
            })}
          </div>
          <h4>Prioritised performance opportunities</h4>
          {(["mobile","desktop"] as const).map(device => <div key={device}>
            <h4>{device === "mobile" ? "Mobile" : "Desktop"}</h4>
            {performance.result[device].opportunities.length ? performance.result[device].opportunities.map((item,i)=><article className="tracking-site-card" key={i}>
              <strong>{item.title}</strong><p>{item.description}</p><p className="workspace-muted">{item.savings || "Potential improvement identified"}</p>
            </article>) : <p className="workspace-muted">No scored Lighthouse opportunities were returned.</p>}
          </div>)}
          {performance.result.notes.map((note,i)=><p className="workspace-muted" key={i}>{note}</p>)}
          <p><a href={performance.result.mobile.reportUrl || "#"} target="_blank" rel="noreferrer">Open Google PageSpeed report</a></p>
        </div> : null}
      </div>
      <h3>Pages inspected ({selected.pagesScanned}/5)</h3>
      <p className="workspace-muted">Only same-origin HTML pages are included. Each page is fetched with public-address and redirect safety checks.</p>
      {selected.pages?.map((page,i)=><article className="tracking-site-card" key={page.url}>
        <div><strong>{i + 1}. {page.title || "Untitled page"}</strong><span>HTTP {page.status}</span></div>
        <p>{page.url}</p>
        <p className="workspace-muted">{page.h1Count} H1 · {page.h2Count} H2 · {page.imageCount} images ({page.imagesMissingAlt} without alt attribute) · {page.internalLinks} internal links · {page.externalLinks} external links</p>
      </article>)}
      <h3>Prioritised findings</h3>
      {selected.findings.length ? selected.findings.map((finding,i)=><article className="tracking-site-card" key={i}>
        <div><strong>{finding.title}</strong><span>{finding.category} · {finding.severity.toUpperCase()}</span></div><p>{finding.detail}</p>
      </article>) : <p>No issues were detected by the checks included in this scan.</p>}
    </section> : null}
    <section className="workspace-panel">
      <p className="workspace-kicker">AUDIT HISTORY</p><h2>Recent prospect audits</h2>
      {audits.length ? audits.map(audit=><article className="tracking-site-card" key={audit.id}>
        <div><strong>{audit.prospectName || audit.websiteUrl}</strong><span>{audit.websiteUrl}</span></div>
        <p><strong>{audit.score}/100</strong> · HTTP {audit.httpStatus ?? "—"} · {audit.responseTimeMs ?? "—"} ms · {new Date(audit.createdAt).toLocaleString("en-ZA")}</p>
        <button type="button" className="auth-button" disabled={historyLoading === audit.id} onClick={() => void openAudit(audit.id)}>
          {historyLoading === audit.id ? "Loading saved audit…" : "View saved findings"}
        </button>
      </article>) : <p className="workspace-muted">No website audits have been saved yet.</p>}
    </section>
  </div>;
}
