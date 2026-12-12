"use client";
import { useEffect, useState } from "react";

type Prospect = { id: string; name: string; websiteUrl: string | null };
type Finding = { title?: string; category?: string; severity?: string; detail?: string };
type AuditResult = { score?: number; httpStatus?: number; title?: string | null; description?: string | null; findings?: Finding[]; pagesScanned?: number; responseTimeMs?: number };
type Site = { websiteUrl: string; status: string; result?: AuditResult; error?: string };
type Snapshot = { comparisonDate: string; prospect: { name: string; websiteUrl: string }; primary: Site; competitors: Site[]; methodology?: { limitations?: string[] } };
type Report = { id: string; createdAt: string; snapshot: Snapshot };

export default function CompetitorIntelligenceManager() {
  const [prospects,setProspects] = useState<Prospect[]>([]);
  const [prospectId,setProspectId] = useState("");
  const [urls,setUrls] = useState(["",""]);
  const [reports,setReports] = useState<Report[]>([]);
  const [selected,setSelected] = useState<Report|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");

  async function loadProspects() {
    const response = await fetch("/elevate/api/owner/prospects",{cache:"no-store"});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Prospects could not be loaded.");
    const rows: Prospect[] = data.prospects || [];
    setProspects(rows);
    if (!prospectId && rows.length) setProspectId(rows[0].id);
  }
  async function loadReports(id:string) {
    if (!id) { setReports([]); return; }
    const response = await fetch("/elevate/api/owner/competitor-intelligence?prospectId="+encodeURIComponent(id),{cache:"no-store"});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Comparison history could not be loaded.");
    setReports(data.reports || []);
  }
  useEffect(()=>{ void loadProspects().catch(e=>setError(e instanceof Error?e.message:"Could not load prospects.")); },[]);
  useEffect(()=>{ if(prospectId) void loadReports(prospectId).catch(e=>setError(e instanceof Error?e.message:"Could not load comparisons.")); },[prospectId]);

  async function compare(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const competitorUrls=urls.map(x=>x.trim()).filter(Boolean);
    if(!prospectId || !competitorUrls.length) { setError("Choose a prospect and enter at least one competitor website."); return; }
    setBusy(true); setError(""); setNotice(""); setSelected(null);
    try {
      const response=await fetch("/elevate/api/owner/competitor-intelligence",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prospectId,competitorUrls})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || "Comparison could not be completed.");
      const report:Report=data.report;
      setSelected(report);
      setNotice("Comparison saved. Evidence reflects the websites at the recorded comparison date.");
      await loadReports(prospectId);
    } catch(e) { setError(e instanceof Error?e.message:"Comparison could not be completed."); }
    finally { setBusy(false); }
  }
  const selectedProspect=prospects.find(p=>p.id===prospectId);
  function SiteCard({site,label}:{site:Site;label:string}) {
    const r=site.result;
    return <article className="tracking-site-card">
      <h3>{label}</h3><p>{site.websiteUrl}</p>
      {r ? <>
        <div className="workspace-summary-grid">
          <article><strong>{r.score ?? "—"}/100</strong><span>Website health score</span></article>
          <article><strong>HTTP {r.httpStatus ?? "—"}</strong><span>Response status</span></article>
          <article><strong>{r.pagesScanned ?? "—"}</strong><span>Pages inspected</span></article>
        </div>
        <p><strong>{r.title || "No page title detected"}</strong></p>
        <p className="workspace-muted">{r.description || "No meta description detected"}</p>
        <h4>Observed findings ({r.findings?.length ?? 0})</h4>
        {(r.findings||[]).slice(0,8).map((f,i)=><p key={i}>{f.severity?.toUpperCase() || "FINDING"} · {f.title || f.category || "Website finding"} — {f.detail || "No further detail."}</p>)}
      </> : <p className="workspace-error">{site.error || "Website could not be assessed."}</p>}
    </article>;
  }
  return <div className="workspace-section">
    <section className="workspace-panel">
      <p className="workspace-kicker">WI-4 · PUBLIC COMPETITOR INTELLIGENCE</p>
      <h2>Compare a prospect with competitors</h2>
      <p className="workspace-muted">Run the same bounded public website checks against a prospect and up to three competitor websites. Each comparison is dated and saved to the prospect record.</p>
      {error ? <p role="alert" className="workspace-error">{error}</p> : null}
      {notice ? <p className="workspace-muted" role="status">{notice}</p> : null}
      <form className="website-audit-form" onSubmit={compare}>
        <label>Prospect<select required value={prospectId} onChange={e=>{setProspectId(e.target.value);setSelected(null);}}><option value="">Choose a prospect</option>{prospects.map(p=><option key={p.id} value={p.id}>{p.name} · {p.websiteUrl || "No website"}</option>)}</select></label>
        <p className="workspace-muted">Prospect website: {selectedProspect?.websiteUrl || "Add a website to this prospect before comparing."}</p>
        {urls.map((url,index)=><label key={index}>Competitor website {index+1}<input type="url" value={url} onChange={e=>setUrls(current=>current.map((v,i)=>i===index?e.target.value:v))} placeholder="https://competitor.co.za"/></label>)}
        {urls.length<3 ? <button type="button" className="auth-link" onClick={()=>setUrls(current=>[...current,""])}>Add another competitor</button> : null}
        <button className="auth-button" disabled={busy || !selectedProspect?.websiteUrl}>{busy?"Assessing public websites…":"Run competitor comparison"}</button>
      </form>
      <p className="workspace-muted">Limit: 2 comparisons per day. Each comparison can inspect one prospect website and up to three competitor websites. All scans use public-address, redirect and response-size safety checks.</p>
    </section>
    {selected ? <section className="workspace-panel">
      <p className="workspace-kicker">SAVED COMPARISON</p>
      <h2>{selected.snapshot.prospect.name}</h2>
      <p className="workspace-muted">Compared {new Date(selected.snapshot.comparisonDate).toLocaleString("en-ZA")} · Report {selected.id}</p>
      <SiteCard site={selected.snapshot.primary} label="Prospect website"/>
      {selected.snapshot.competitors.map((site,i)=><SiteCard key={site.websiteUrl} site={site} label={"Competitor "+(i+1)}/>)}
      <h3>How to interpret this comparison</h3>
      <p className="workspace-muted">Scores are Ekhaya Elevate rule-based public website health assessments. They are not Google rankings, traffic estimates or a complete measure of business performance.</p>
      {(selected.snapshot.methodology?.limitations||[]).map((item,i)=><p className="workspace-muted" key={i}>• {item}</p>)}
    </section>:null}
    <section className="workspace-panel">
      <h2>Comparison history</h2>
      {reports.length?reports.map(report=><article className="tracking-site-card" key={report.id}>
        <strong>{report.snapshot.prospect.name}</strong>
        <p>{new Date(report.createdAt).toLocaleString("en-ZA")} · {report.snapshot.competitors.length} competitor(s)</p>
        <button type="button" className="auth-button" onClick={()=>setSelected(report)}>Open saved comparison</button>
      </article>):<p className="workspace-muted">No competitor comparisons have been saved for this prospect.</p>}
    </section>
  </div>;
}
