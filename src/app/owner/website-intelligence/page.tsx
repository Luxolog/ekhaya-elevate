import Link from "next/link";
import { requireOwner } from "@/lib/owner";
import WebsiteIntelligenceManager from "@/components/website-intelligence-manager";

export const dynamic = "force-dynamic";

export default async function WebsiteIntelligencePage() {
  await requireOwner();
  return <main className="workspace-shell">
    <header className="workspace-topbar">
      <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
      <nav><Link className="auth-link" href="/owner/">Owner overview</Link><Link className="auth-link" href="/owner/prospects/">Prospects</Link><Link className="auth-link" href="/owner/analytics/">Website analytics</Link><Link className="auth-link" href="/owner/competitor-intelligence/">Competitor Intelligence</Link></nav>
    </header>
    <section className="workspace-hero">
      <div><p className="auth-eyebrow">EKHAYA ELEVATE · WEBSITE INTELLIGENCE</p><h1>Website Intelligence</h1><p>Turn public website evidence into a practical prospect conversation. Scan, review findings and retain an audit history.</p></div>
      <aside className="workspace-score"><span>WORKSTREAM</span><strong>WI-1</strong><small>Public website audit foundation</small></aside>
    </section>
    <WebsiteIntelligenceManager />
    <p className="workspace-disclaimer">The scanner samples up to five same-origin public HTML pages. It does not crawl an entire site, claim keyword rankings, estimate traffic, measure Core Web Vitals or access private Search Console data.</p>
  </main>;
}
