import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth/server";
import { sql } from "@/db";

type Recommendation = { priority: "high" | "medium" | "low"; title: string; reason: string; action: string };

export default async function DiscoverPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) redirect("/sign-in");
  const rows = await sql`
    SELECT b.name, b.industry, b.website_url, b.email, b.phone, b.city, b.province,
           b.has_google_business_profile,
           p.primary_category, p.short_description, p.services, p.keywords,
           p.seo_title, p.seo_description, p.social_bio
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
    ["Search keywords",Boolean(b.keywords?.length),"Add the terms customers may use to find you."],
    ["SEO page title",Boolean(b.seo_title),"Add a concise title describing your business and service."],
    ["SEO description",Boolean(b.seo_description),"Write a short search-result summary that explains your offer."],
    ["Social profile bio",Boolean(b.social_bio),"Prepare a consistent short description for social channels."]
  ] as const;
  const done=checks.filter(x=>x[1]).length;
  const recommendations: Recommendation[] = [];
  if (!b.website_url) recommendations.push({priority:"high",title:"Add a business website",reason:"Your profile has no website address yet, so this workspace cannot point customers to a place to learn more or enquire.",action:"Add your website URL in business setup."});
  if (!b.phone) recommendations.push({priority:"high",title:"Add a direct phone or WhatsApp contact",reason:"A direct contact route helps interested customers take the next step without searching for your details.",action:"Add a business phone or WhatsApp number."});
  if (!b.city || !b.province) recommendations.push({priority:"high",title:"Complete your service location",reason:"Your city and province are missing from the submitted profile. Location context is especially useful for businesses serving a local area.",action:"Enter your city and province."});
  if (!b.primary_category) recommendations.push({priority:"high",title:"Choose one primary business category",reason:"A clear category tells people what your business does at a glance and helps keep your profile messaging focused.",action:"Set the primary category in your business profile."});
  if (!b.short_description) recommendations.push({priority:"medium",title:"Write a customer-friendly business description",reason:"There is no short description yet to explain your offer, audience or main benefit.",action:"Add a 1–2 sentence business description."});
  if (!b.services?.length) recommendations.push({priority:"medium",title:"List your products or services",reason:"Specific services make your profile more useful and give customers a clearer idea of what to ask for.",action:"Add your main services or products."});
  if (!b.keywords?.length) recommendations.push({priority:"medium",title:"Identify customer search phrases",reason:"The profile has no keywords yet. Start with real phrases customers might use for your service, category and area.",action:"Add 3–5 relevant customer search phrases."});
  if (!b.seo_title || !b.seo_description) recommendations.push({priority:"medium",title:"Prepare your search-result wording",reason:"SEO title and description fields are incomplete. This workspace has not checked how your site currently appears in search.",action:"Draft a clear page title and short description for your website."});
  if (!b.social_bio) recommendations.push({priority:"low",title:"Create a consistent social bio",reason:"A short consistent bio helps keep your business description aligned across social channels.",action:"Write a short bio with your offer, area and contact route."});
  if (b.has_google_business_profile === false) recommendations.push({priority:"high",title:"Consider setting up a Google Business Profile",reason:"Your onboarding information indicates that you do not currently have one. This is a suggested next step—not a Google listing verification.",action:"Create or claim a profile if your business is eligible."});
  if (recommendations.length===0) recommendations.push({priority:"low",title:"Your submitted profile is well covered",reason:"The fields used in this starter assessment are filled in. This does not confirm search ranking, listing accuracy or external visibility.",action:"Next, connect or review external business channels for a live audit."});
  const priorityLabel={high:"High priority",medium:"Recommended",low:"Next step"};
  return <main className="workspace-shell"><header className="workspace-topbar"><Link href="/dashboard" className="workspace-brand">ekhaya<span>elevate</span></Link><Link href="/dashboard" className="workspace-back">← Workspace</Link></header><section className="discover-head"><p className="workspace-eyebrow">DISCOVER · BUSINESS VISIBILITY</p><h1>Your visibility starting point</h1><p>This assessment uses the business information you submitted. It identifies profile gaps and practical next steps; it is not a live Google, search engine or website audit.</p><div className="discover-score"><div><strong>{Math.round(done/checks.length*100)}%</strong><span>Profile completeness</span></div><div className="discover-score-track"><i style={{width:`${done/checks.length*100}%`}} /></div><small>{done} of {checks.length} profile details provided</small></div></section><section className="discover-checklist"><div className="workspace-section-head"><div><p className="workspace-eyebrow">PROFILE REVIEW</p><h2>What’s in place—and what’s missing</h2></div><span>{checks.length-done} gaps</span></div>{checks.map(([title,ok,detail])=><article className="discover-check" key={title}><span className={ok?"check-ok":"check-missing"}>{ok?"✓":"＋"}</span><div><strong>{title}</strong><p>{detail}</p></div><span className="check-status">{ok?"Added":"Needs attention"}</span></article>)}<Link className="discover-cta" href="/onboarding">Update business details →</Link></section><section className="discover-checklist"><div className="workspace-section-head"><div><p className="workspace-eyebrow">YOUR ACTION PLAN</p><h2>Prioritised visibility recommendations</h2><p>Recommendations are based on the profile data currently saved in Elevate.</p></div><span>{recommendations.length} suggested actions</span></div>{recommendations.map((item)=><article className="discover-check" key={item.title}><span className={item.priority==="high"?"check-missing":"check-status"}>{item.priority==="high"?"!":"→"}</span><div><strong>{item.title}</strong><p>{item.reason}</p><p><b>Next action:</b> {item.action}</p></div><span className="check-status">{priorityLabel[item.priority]}</span></article>)}</section><footer className="workspace-footer"><span>Discover · Ekhaya Elevate</span><Link href="/dashboard">Back to workspace</Link></footer></main>;
}
