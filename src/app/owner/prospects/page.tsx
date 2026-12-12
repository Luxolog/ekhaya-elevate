import Link from "next/link";
import { requireOwner } from "@/lib/owner";
import ProspectManager from "@/components/prospect-manager";
export const dynamic="force-dynamic";
export default async function ProspectsPage(){
 await requireOwner();
 return <main className="workspace-shell">
  <header className="workspace-topbar"><Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link><nav><Link className="auth-link" href="/owner/">Owner overview</Link><Link className="auth-link" href="/owner/website-intelligence/">Website Intelligence</Link><Link className="auth-link" href="/owner/analytics/">Website analytics</Link></nav></header>
  <section className="workspace-hero"><div><p className="auth-eyebrow">EKHAYA ELEVATE · CLIENT ACQUISITION</p><h1>Prospect Management</h1><p>Manage leads, attach website audit evidence, propose services and record follow-ups.</p></div><aside className="workspace-score"><span>WORKSTREAM</span><strong>PA-1</strong><small>Prospect pipeline foundation</small></aside></section>
  <ProspectManager/>
  <p className="workspace-disclaimer">Prospect records are private owner workspace data. Public website audits do not provide private visitor analytics or search ranking data.</p>
 </main>;
}
