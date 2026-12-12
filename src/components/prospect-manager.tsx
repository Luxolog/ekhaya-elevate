"use client";
import { useEffect,useState } from "react";
type Prospect={id:string;name:string;websiteUrl:string|null;email:string|null;phone:string|null;whatsapp:string|null;contactPerson:string|null;industry:string|null;location:string|null;leadSource:string|null;notes:string|null;stage:string;estimatedValue:string|null;nextFollowUpAt:string|null;updatedAt:string;convertedBusinessId:string|null;createdAt:string};
type Audit={id:string;prospectName:string|null;websiteUrl:string;score:number;createdAt:string};
type Activity={id:string;activityType:string;title:string;body:string|null;createdAt:string;dueAt:string|null;completedAt:string|null};
type Service={id:string;serviceName:string;description:string|null;proposedPrice:string|null;status:string};
type AuditLink={audit:{id:string;websiteUrl:string;score:number;createdAt:string;result:Record<string,unknown>}};
type Detail={prospect:Prospect;activities:Activity[];services:Service[];audits:AuditLink[]};
const stages=[["new_lead","New Lead"],["researching","Researching"],["audit_completed","Audit Completed"],["report_sent","Report Sent"],["contacted","Contacted"],["meeting_scheduled","Meeting Scheduled"],["proposal_sent","Proposal Sent"],["negotiation","Negotiation"],["converted","Converted"],["not_interested","Not Interested"],["lost","Lost"]];
const services=["Website design and development","Website analytics and visitor intelligence","SEO and website visibility improvements","Business profile optimisation","Digital content and marketing support","Website performance improvements","Digital business solutions"];

type AuditFinding={category?:string;severity?:string;title?:string;detail?:string};
function compareAuditFindings(latest:Record<string,unknown>,previous:Record<string,unknown>){
 const read=(v:unknown):AuditFinding[]=>Array.isArray(v)?v.filter((x):x is AuditFinding=>!!x&&typeof x==="object") as AuditFinding[]:[];
 const key=(f:AuditFinding)=>(f.category||"general").toLowerCase()+"::"+(f.title||f.detail||"untitled").trim().toLowerCase();
 const now=read(latest.findings),before=read(previous.findings);
 const old=new Map(before.map(f=>[key(f),f])),fresh=new Map(now.map(f=>[key(f),f]));
 return {added:now.filter(f=>!old.has(key(f))),resolved:before.filter(f=>!fresh.has(key(f))),unchanged:now.filter(f=>old.has(key(f)))};
}

export default function ProspectManager(){
 const [items,setItems]=useState<Prospect[]>([]),[audits,setAudits]=useState<Audit[]>([]),[selected,setSelected]=useState<Detail|null>(null);
 const [name,setName]=useState(""),[websiteUrl,setWebsiteUrl]=useState(""),[industry,setIndustry]=useState(""),[location,setLocation]=useState("");
 const [auditId,setAuditId]=useState(""),[selectedAuditId,setSelectedAuditId]=useState(""),[activityTitle,setActivityTitle]=useState(""),[activityBody,setActivityBody]=useState(""),[activityType,setActivityType]=useState("note");
 const [serviceName,setServiceName]=useState(services[0]),[servicePrice,setServicePrice]=useState(""),[activityDueAt,setActivityDueAt]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [search,setSearch]=useState(""),[stageFilter,setStageFilter]=useState("all"),[sortBy,setSortBy]=useState("updated"),[followFilter,setFollowFilter]=useState("all");
 async function refresh(){const [p,a]=await Promise.all([fetch("/elevate/api/owner/prospects",{cache:"no-store"}),fetch("/elevate/api/owner/website-audits",{cache:"no-store"})]);if(p.ok){const d=await p.json();setItems(d.prospects||[])}if(a.ok){const d=await a.json();setAudits(d.audits||[])}}
 async function open(id:string){const r=await fetch("/elevate/api/owner/prospects/"+id,{cache:"no-store"});if(r.ok)setSelected(await r.json())}
 useEffect(()=>{void refresh()},[]);
 const filteredItems=items.filter(p=>{
  const term=search.trim().toLowerCase();
  const matchesText=!term||[p.name,p.websiteUrl,p.email,p.phone,p.whatsapp,p.contactPerson].some(v=>(v||"").toLowerCase().includes(term));
  const matchesStage=stageFilter==="all"||p.stage===stageFilter;
  const due=p.nextFollowUpAt?new Date(p.nextFollowUpAt).getTime():null,now=Date.now();
  const matchesFollow=followFilter==="all"||(followFilter==="overdue"&&due!==null&&due<now)||(followFilter==="upcoming"&&due!==null&&due>=now);
  return matchesText&&matchesStage&&matchesFollow;
 }).sort((a,b)=>{
  if(sortBy==="name")return a.name.localeCompare(b.name);
  if(sortBy==="value")return Number(b.estimatedValue||0)-Number(a.estimatedValue||0);
  if(sortBy==="followup")return (a.nextFollowUpAt?new Date(a.nextFollowUpAt).getTime():Infinity)-(b.nextFollowUpAt?new Date(b.nextFollowUpAt).getTime():Infinity);
  if(sortBy==="stage")return a.stage.localeCompare(b.stage);
  if(sortBy==="created")return new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime();
  return new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime();
 });
 async function create(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await fetch("/elevate/api/owner/prospects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,websiteUrl:websiteUrl||null,industry:industry||null,location:location||null,auditId:auditId||null,leadSource:auditId?"website_audit":"manual"})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not create prospect.");setName("");setWebsiteUrl("");setIndustry("");setLocation("");setAuditId("");await refresh();await open(d.prospect.id)}catch(e){setError(e instanceof Error?e.message:"Could not create prospect.")}finally{setBusy(false)}}
 async function saveProfile(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!selected)return;const form=new FormData(e.currentTarget);const follow=form.get("nextFollowUpAt") as string;const payload={email:form.get("email")||null,phone:form.get("phone")||null,whatsapp:form.get("whatsapp")||null,contactPerson:form.get("contactPerson")||null,industry:form.get("industry")||null,location:form.get("location")||null,leadSource:form.get("leadSource")||null,estimatedValue:form.get("estimatedValue")||null,notes:form.get("notes")||null,nextFollowUpAt:follow?new Date(follow).toISOString():null};const r=await fetch("/elevate/api/owner/prospects/"+selected.prospect.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok){setError(d.error||"Prospect details could not be saved.");return}await refresh();await open(selected.prospect.id)}
 async function changeStage(id:string,stage:string){const r=await fetch("/elevate/api/owner/prospects/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({stage})});const d=await r.json();if(!r.ok){setError(d.error||"Stage update failed.");return}await refresh();await open(id)}
 async function completeFollowup(activityId:string,completed:boolean){if(!selected)return;const r=await fetch("/elevate/api/owner/prospects/"+selected.prospect.id+"/activities",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({activityId,completed})});const d=await r.json();if(!r.ok){setError(d.error||"Follow-up could not be updated.");return}await open(selected.prospect.id)}
 async function addActivity(e:React.FormEvent){e.preventDefault();if(!selected)return;const r=await fetch("/elevate/api/owner/prospects/"+selected.prospect.id+"/activities",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({activityType,title:activityTitle,body:activityBody||null,dueAt:activityDueAt?new Date(activityDueAt).toISOString():null})});const d=await r.json();if(!r.ok){setError(d.error||"Activity could not be saved.");return}setActivityTitle("");setActivityBody("");setActivityDueAt("");await open(selected.prospect.id)}
 async function attachAudit(e:React.FormEvent){e.preventDefault();if(!selected||!selectedAuditId)return;const r=await fetch("/elevate/api/owner/prospects/"+selected.prospect.id+"/audits",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({auditId:selectedAuditId})});const d=await r.json();if(!r.ok){setError(d.error||"Audit could not be linked.");return}setSelectedAuditId("");await open(selected.prospect.id)}
 async function addService(e:React.FormEvent){e.preventDefault();if(!selected)return;const r=await fetch("/elevate/api/owner/prospects/"+selected.prospect.id+"/services",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({serviceName,proposedPrice:servicePrice||null})});const d=await r.json();if(!r.ok){setError(d.error||"Service could not be saved.");return}setServicePrice("");await open(selected.prospect.id)}
 async function convertProspect(){if(!selected)return;if(!window.confirm("Convert this prospect to an Ekhaya business record? This does not activate a merchant account, subscription or payment."))return;setBusy(true);setError("");try{const r=await fetch("/elevate/api/owner/prospects/"+selected.prospect.id+"/convert",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({confirm:true})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Conversion failed.");await refresh();await open(selected.prospect.id)}catch(e){setError(e instanceof Error?e.message:"Conversion failed.")}finally{setBusy(false)}}
 return <div className="workspace-section">
  <section className="workspace-panel"><p className="workspace-kicker">PROSPECT ACQUISITION</p><h2>Add a prospect</h2><p className="workspace-muted">Create a lead manually or attach an existing saved website audit. Prospects remain separate from registered merchant accounts.</p>
   <form className="website-audit-form" onSubmit={create}>
    <label>Business name<input required maxLength={180} value={name} onChange={e=>setName(e.target.value)} placeholder="Business name"/></label>
    <label>Website URL<input type="url" value={websiteUrl} onChange={e=>setWebsiteUrl(e.target.value)} placeholder="https://example.co.za"/></label>
    <label>Industry<input value={industry} onChange={e=>setIndustry(e.target.value)} placeholder="Industry"/></label>
    <label>Location<input value={location} onChange={e=>setLocation(e.target.value)} placeholder="Town or city"/></label>
    <label>Attach existing website audit<select value={auditId} onChange={e=>setAuditId(e.target.value)}><option value="">No audit selected</option>{audits.map(a=><option key={a.id} value={a.id}>{a.prospectName||a.websiteUrl} · {a.score}/100 · {new Date(a.createdAt).toLocaleDateString("en-ZA")}</option>)}</select></label>
    <button className="auth-button" disabled={busy}>{busy?"Saving…":"Create prospect"}</button>
   </form>{error?<p role="alert" className="workspace-error">{error}</p>:null}
  </section>
  <section className="workspace-summary-grid">
   <article className="workspace-panel"><p className="workspace-kicker">TOTAL PROSPECTS</p><h2>{items.length}</h2></article>
   <article className="workspace-panel"><p className="workspace-kicker">ACTIVE PIPELINE</p><h2>{items.filter(x=>!["converted","not_interested","lost"].includes(x.stage)).length}</h2></article>
   <article className="workspace-panel"><p className="workspace-kicker">FOLLOW-UPS DUE</p><h2>{items.filter(x=>x.nextFollowUpAt&&new Date(x.nextFollowUpAt)<new Date()).length}</h2></article>
  </section>
  <section className="workspace-panel"><p className="workspace-kicker">SALES PIPELINE</p><h2>Prospects</h2>
   <div className="website-audit-form">
    <label>Search prospects<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Business, domain, email or contact"/></label>
    <label>Pipeline stage<select value={stageFilter} onChange={e=>setStageFilter(e.target.value)}><option value="all">All stages</option>{stages.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>Follow-up status<select value={followFilter} onChange={e=>setFollowFilter(e.target.value)}><option value="all">All follow-ups</option><option value="overdue">Overdue</option><option value="upcoming">Upcoming</option></select></label>
    <label>Sort by<select value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="updated">Recently updated</option><option value="created">Recently added</option><option value="name">Business name</option><option value="value">Opportunity value</option><option value="followup">Next follow-up</option><option value="stage">Pipeline stage</option></select></label>
   </div>
   <p className="workspace-muted">Showing {filteredItems.length} of {items.length} prospects.</p>
   {filteredItems.length?filteredItems.map(p=><article className="tracking-site-card" key={p.id}>
    <div><strong>{p.name}</strong><span>{p.websiteUrl||"No website recorded"}{p.industry?" · "+p.industry:""}</span></div>
    <div><select aria-label={"Pipeline stage for "+p.name} value={p.stage} onChange={e=>void changeStage(p.id,e.target.value)}>{stages.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><button className="auth-link" type="button" onClick={()=>void open(p.id)}>Open prospect</button></div>
    <p>{p.location||"Location not recorded"} · {p.estimatedValue?"R"+p.estimatedValue+" opportunity":"No opportunity value"}{p.nextFollowUpAt?" · Follow-up "+new Date(p.nextFollowUpAt).toLocaleDateString("en-ZA"):""}</p>
   </article>):<p className="workspace-muted">{items.length?"No prospects match these filters.":"No prospects have been added yet."}</p>}
  </section>
  {selected?<section className="workspace-panel">
   <p className="workspace-kicker">PROSPECT WORKSPACE</p><h2>{selected.prospect.name}</h2><p>{selected.prospect.websiteUrl||"No website recorded"}</p><p><a className="auth-link" href={"/owner/prospects/"+selected.prospect.id+"/report/"}>Open branded prospect report</a></p><p><a className="auth-link" href={"/owner/prospects/"+selected.prospect.id+"/reports/"}>Open saved report history</a></p>
   <label>Pipeline stage<select value={selected.prospect.stage} onChange={e=>void changeStage(selected.prospect.id,e.target.value)}>{stages.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   <h3>Business and opportunity details</h3>
   <form className="website-audit-form" onSubmit={saveProfile}>
    <label>Business email<input name="email" type="email" defaultValue={selected.prospect.email||""}/></label>
    <label>Telephone<input name="phone" defaultValue={selected.prospect.phone||""}/></label>
    <label>WhatsApp<input name="whatsapp" defaultValue={selected.prospect.whatsapp||""}/></label>
    <label>Contact person<input name="contactPerson" defaultValue={selected.prospect.contactPerson||""}/></label>
    <label>Industry<input name="industry" defaultValue={selected.prospect.industry||""}/></label>
    <label>Location<input name="location" defaultValue={selected.prospect.location||""}/></label>
    <label>Lead source<input name="leadSource" defaultValue={selected.prospect.leadSource||""}/></label>
    <label>Estimated opportunity value (ZAR)<input name="estimatedValue" inputMode="decimal" defaultValue={selected.prospect.estimatedValue||""}/></label>
    <label>Next follow-up<input name="nextFollowUpAt" type="datetime-local" defaultValue={selected.prospect.nextFollowUpAt?new Date(selected.prospect.nextFollowUpAt).toISOString().slice(0,16):""}/></label>
    <label>Internal notes<textarea name="notes" defaultValue={selected.prospect.notes||""} maxLength={10000}/></label>
    <button className="auth-button">Save prospect details</button>
   </form>
   <h3>Saved audit snapshots ({selected.audits.length})</h3>{selected.audits.length>1?(()=>{const latest=selected.audits[0].audit,previous=selected.audits[1].audit,delta=latest.score-previous.score,changes=compareAuditFindings(latest.result,previous.result);return <section className="tracking-site-card"><strong>Audit comparison</strong><p>{new Date(latest.createdAt).toLocaleDateString("en-ZA")} versus {new Date(previous.createdAt).toLocaleDateString("en-ZA")}</p><p>Score: {previous.score}/100 → {latest.score}/100 ({delta>0?"+":""}{delta} points)</p><p>New findings: {changes.added.length} · Resolved: {changes.resolved.length} · Still present: {changes.unchanged.length}</p>{changes.added.map((f,i)=><p key={"n"+i}>New: {f.title||f.detail||f.category||"Finding"} ({f.severity||"severity unavailable"})</p>)}{changes.resolved.map((f,i)=><p key={"r"+i}>Resolved: {f.title||f.detail||f.category||"Finding"}</p>)}{changes.unchanged.map((f,i)=><p key={"u"+i}>Still present: {f.title||f.detail||f.category||"Finding"}</p>)}<p className="workspace-muted">Only findings stored in both snapshots are compared. Missing evidence is not treated as a resolved issue.</p></section>})():null}<form className="website-audit-form" onSubmit={attachAudit}><label>Attach another saved audit<select value={selectedAuditId} onChange={e=>setSelectedAuditId(e.target.value)}><option value="">Choose audit</option>{audits.filter(a=>!selected.audits.some(x=>x.audit.id===a.id)).map(a=><option key={a.id} value={a.id}>{a.prospectName||a.websiteUrl} · {a.score}/100</option>)}</select></label><button className="auth-button" disabled={!selectedAuditId}>Attach audit snapshot</button></form>
   {selected.audits.length?selected.audits.map(a=><article className="tracking-site-card" key={a.audit.id}><strong>{a.audit.websiteUrl}</strong><p>Score {a.audit.score}/100 · {new Date(a.audit.createdAt).toLocaleString("en-ZA")}</p><p className="workspace-muted">Immutable saved audit snapshot. Reports use the latest linked snapshot.</p></article>):<p className="workspace-muted">No audits linked yet. Run a website audit and attach it when creating a prospect.</p>}
   <h3>Business conversion</h3>{selected.prospect.convertedBusinessId?<p className="workspace-muted">Linked business record: {selected.prospect.convertedBusinessId}. Merchant onboarding and billing remain separate.</p>:<div className="tracking-site-card"><p>Convert this prospect into a draft business record. A registered and verified merchant user is linked only when the matching account already exists. No subscription or payment is activated.</p><button className="auth-button" type="button" disabled={busy||["not_interested","lost"].includes(selected.prospect.stage)} onClick={()=>void convertProspect()}>{busy?"Converting…":"Confirm business conversion"}</button></div>}<h3>Proposed services</h3>{selected.services.map(s=><article className="tracking-site-card" key={s.id}><strong>{s.serviceName}</strong><p>{s.description||"No description"} · {s.proposedPrice?"R"+s.proposedPrice:"Price not set"} · {s.status}</p></article>)}
   <form className="website-audit-form" onSubmit={addService}><label>Service<select value={serviceName} onChange={e=>setServiceName(e.target.value)}>{services.map(s=><option key={s}>{s}</option>)}</select></label><label>Proposed price (ZAR)<input inputMode="decimal" value={servicePrice} onChange={e=>setServicePrice(e.target.value)} placeholder="Optional"/></label><button className="auth-button">Add proposed service</button></form>
   <h3>Activity timeline</h3>{selected.activities.map(a=><article className="tracking-site-card" key={a.id}><div><strong>{a.title}</strong><span>{a.activityType} · {new Date(a.createdAt).toLocaleString("en-ZA")}</span></div>{a.body?<p>{a.body}</p>:null}{a.dueAt?<p>Due {new Date(a.dueAt).toLocaleString("en-ZA")} · {a.completedAt?"Completed":"Open"}</p>:null}{a.activityType==="follow_up"?<button type="button" className="auth-link" onClick={()=>void completeFollowup(a.id,!a.completedAt)}>{a.completedAt?"Reopen follow-up":"Mark follow-up complete"}</button>:null}</article>)}
   <form className="website-audit-form" onSubmit={addActivity}><label>Activity type<select value={activityType} onChange={e=>setActivityType(e.target.value)}>{["note","call","meeting","email","proposal","follow_up"].map(x=><option key={x}>{x}</option>)}</select></label><label>Title<input required maxLength={180} value={activityTitle} onChange={e=>setActivityTitle(e.target.value)} placeholder="e.g. Initial call completed"/></label><label>Notes<textarea value={activityBody} onChange={e=>setActivityBody(e.target.value)} maxLength={10000}/></label><label>Follow-up date (optional)<input type="datetime-local" value={activityDueAt} onChange={e=>setActivityDueAt(e.target.value)}/></label><button className="auth-button">Record activity</button></form>
  </section>:null}
 </div>;
}
