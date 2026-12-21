import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth/server";
import { sql } from "@/db";

export default async function DiscoverPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) redirect("/sign-in");
  const rows = await sql`
    SELECT b.name, b.industry, b.website_url, b.email, b.phone, b.city, b.province,
           p.primary_category, p.short_description, p.services, p.keywords
    FROM business_memberships m
    JOIN businesses b ON b.id=m.business_id
    LEFT JOIN business_profiles p ON p.business_id=b.id
    WHERE m.auth_user_id=${session.user.id} AND m.status='active'
    ORDER BY m.created_at ASC LIMIT 1
  `;
  if (!rows.length) redirect("/onboarding");
  const b=rows[0];
  const checks=[
    ["Business name",Boolean(b.name),"Registered business name is present."],
    ["Industry",Boolean(b.industry),"Tell customers what kind of business you run."],
    ["Website",Boolean(b.website_url),"Add your website so people can explore your business."],
    ["Contact email",Boolean(b.email),"Make it easy for customers to contact you."],
    ["Phone number",Boolean(b.phone),"Add a direct contact number."],
    ["Location",Boolean(b.city&&b.province),"Include your city and province for local discovery."],
    ["Primary category",Boolean(b.primary_category),"Choose a clear primary business category."],
    ["Business description",Boolean(b.short_description),"Describe what you offer in customer-friendly language."],
    ["Services",Boolean(b.services?.length),"List the services or products you provide."],
    ["Search keywords",Boolean(b.keywords?.length),"Add the terms customers may use to find you."]
  ];
  const done=checks.filter(x=>x[1]).length;
  return <main className="workspace-shell"><header className="workspace-topbar"><Link href="/dashboard" className="workspace-brand">ekhaya<span>elevate</span></Link><Link href="/dashboard" className="workspace-back">← Workspace</Link></header><section className="discover-head"><p className="workspace-eyebrow">DISCOVER · BUSINESS VISIBILITY</p><h1>Your visibility starting point</h1><p>We’re checking the information you’ve supplied in Elevate. This is a profile completeness review—not a live search engine or Google Business audit.</p><div className="discover-score"><div><strong>{Math.round(done/checks.length*100)}%</strong><span>Profile completeness</span></div><div className="discover-score-track"><i style={{width:`${done/checks.length*100}%`}} /></div><small>{done} of {checks.length} foundational details provided</small></div></section><section className="discover-checklist"><div className="workspace-section-head"><div><p className="workspace-eyebrow">PROFILE REVIEW</p><h2>What’s in place—and what’s missing</h2></div><span>{checks.length-done} actions to complete</span></div>{checks.map(([title,ok,detail])=><article className="discover-check" key={title as string}><span className={ok?"check-ok":"check-missing"}>{ok?"✓":"＋"}</span><div><strong>{title as string}</strong><p>{detail as string}</p></div><span className="check-status">{ok?"Added":"Needs attention"}</span></article>)}<Link className="discover-cta" href="/onboarding">Update business details →</Link></section><footer className="workspace-footer"><span>Discover · Ekhaya Elevate</span><Link href="/dashboard">Back to workspace</Link></footer></main>;
}
