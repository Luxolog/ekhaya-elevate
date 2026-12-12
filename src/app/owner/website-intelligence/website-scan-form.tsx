"use client";

import { useState, type FormEvent } from "react";

type Issue = { severity: "critical" | "important" | "minor"; category: string; title: string; detail: string; evidence: string };
type ScanResult = {
  requestedUrl: string; finalUrl: string; scannedAt: string; score: number; pagesScanned: number;
  issues: Issue[];
  pages: Array<{ url: string; status: number; title: string | null; metaDescription: string | null; h1Count: number; imagesMissingAlt: number }>;
  signals: { limitations?: string[] };
  robotsTxt: { available: boolean; disallowAll: boolean };
  sitemap: { available: boolean; urlsFound: number };
};

export default function WebsiteScanForm() {
  const [url, setUrl] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/elevate/api/owner/website-scans/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, businessName, contactName, email, phone }),
      });
      const payload = await response.json() as { error?: string; result?: ScanResult };
      if (!response.ok || !payload.result) throw new Error(payload.error || "The scan could not be completed.");
      setResult(payload.result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The scan could not be completed.");
    } finally {
      setLoading(false);
    }
  }

  return <section className="auth-card" style={{ width: "100%", maxWidth: 960, marginTop: 24 }}>
    <p className="auth-eyebrow">PROSPECT DISCOVERY</p>
    <h2 style={{ marginTop: 0 }}>Scan a business website</h2>
    <p className="auth-muted">Run a bounded public-site crawl, save the result as a prospect and identify evidence-based improvement opportunities. No business registration or authorisation is required for this public crawl; no contact is made.</p>
    <form onSubmit={submit} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14 }}>
      <label style={{ display: "grid", gap: 6, gridColumn: "1 / -1" }}>Website URL
        <input required type="text" inputMode="url" placeholder="https://example.co.za" value={url} onChange={(event) => setUrl(event.target.value)} />
      </label>
      <label style={{ display: "grid", gap: 6 }}>Business name (optional)
        <input value={businessName} onChange={(event) => setBusinessName(event.target.value)} maxLength={180} />
      </label>
      <label style={{ display: "grid", gap: 6 }}>Contact name (optional)
        <input value={contactName} onChange={(event) => setContactName(event.target.value)} maxLength={160} />
      </label>
      <label style={{ display: "grid", gap: 6 }}>Business email (optional)
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} />
      </label>
      <label style={{ display: "grid", gap: 6 }}>Business phone (optional)
        <input value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} />
      </label>
      <div style={{ gridColumn: "1 / -1" }}>
        <button className="auth-button" type="submit" disabled={loading}>{loading ? "Scanning public website…" : "Scan website and save prospect"}</button>
      </div>
    </form>
    {error && <p role="alert" style={{ color: "#b42318", marginTop: 16 }}>{error}</p>}
    {result && <section aria-live="polite" style={{ marginTop: 24, borderTop: "1px solid #e5e7eb", paddingTop: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
        <div style={{ width: 104, height: 104, borderRadius: "50%", border: "8px solid #d6e5dc", display: "grid", placeItems: "center" }}>
          <div style={{ textAlign: "center" }}><strong style={{ display: "block", fontSize: 30 }}>{result.score}</strong><small>/100</small></div>
        </div>
        <div><p className="auth-eyebrow">WEBSITE HEALTH SCORE</p><h3 style={{ margin: "4px 0" }}>{result.finalUrl}</h3><p className="auth-muted">{result.pagesScanned} pages sampled · {result.issues.length} findings · {new Date(result.scannedAt).toLocaleString("en-ZA")}</p></div>
      </div>
      <p><strong>Critical:</strong> {result.issues.filter((item) => item.severity === "critical").length} &nbsp; <strong>Important:</strong> {result.issues.filter((item) => item.severity === "important").length} &nbsp; <strong>Minor:</strong> {result.issues.filter((item) => item.severity === "minor").length}</p>
      <h3>Audit findings</h3>
      {result.issues.length ? result.issues.map((item, index) => <article key={item.title + index} style={{ borderTop: "1px solid #e5e7eb", padding: "12px 0" }}>
        <p style={{ margin: "0 0 4px" }}><strong>{item.title}</strong> <small>· {item.severity} · {item.category}</small></p>
        <p style={{ margin: "0 0 4px" }}>{item.detail}</p><small>Evidence: {item.evidence}</small>
      </article>) : <p>No issues were detected by the checks included in this initial crawl.</p>}
      <h3>Important limitations</h3>
      <ul>{(result.signals.limitations || []).map((item) => <li key={item}>{item}</li>)}</ul>
      <p className="auth-muted">This scan does not report Google rankings, search traffic, impressions, clicks, mobile rendering or Core Web Vitals. Those require separate authorised data or measurement integrations.</p>
    </section>}
  </section>;
}
