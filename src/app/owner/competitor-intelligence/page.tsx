import Link from "next/link";
import { requireOwner } from "@/lib/owner";
import CompetitorIntelligenceManager from "@/components/competitor-intelligence-manager";

export const dynamic = "force-dynamic";
export default async function CompetitorIntelligencePage() {
  await requireOwner();
  return <main className="workspace-shell">
    <header className="workspace-topbar">
      <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
      <nav>
        <Link className="auth-link" href="/owner/">Owner overview</Link>
        <Link className="auth-link" href="/owner/prospects/">Prospects</Link>
        <Link className="auth-link" href="/owner/website-intelligence/">Website Intelligence</Link>
      </nav>
    </header>
    <section className="workspace-hero">
      <div><p className="auth-eyebrow">EKHAYA ELEVATE · MARKET INTELLIGENCE</p><h1>Competitor Intelligence</h1><p>Compare public website evidence to identify visible opportunities for a prospect conversation.</p></div>
      <aside className="workspace-score"><span>WORKSTREAM</span><strong>WI-4</strong><small>Public competitor comparison</small></aside>
    </section>
    <CompetitorIntelligenceManager/>
    <p className="workspace-disclaimer">Only public website evidence is assessed. Search Console data requires explicit website-owner authorisation. No competitor traffic, keyword rankings, revenue or conversion data is estimated.</p>
  </main>;
}
