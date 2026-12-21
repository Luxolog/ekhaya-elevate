import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth/server";
import { sql } from "@/db";
import SignOutButton from "@/components/SignOutButton";

const modules = [
  { name: "Discover", href: "/discover", label: "Visibility & presence", detail: "Review your business information and find the key gaps to improve online discoverability.", mark: "01" },
  { name: "Convert", href: "/convert", label: "Turn interest into enquiries", detail: "Prepare clear offers, contact paths and conversion-focused business messaging.", mark: "02" },
  { name: "Grow", href: "/grow", label: "Build a growth routine", detail: "Plan useful updates, content and repeatable actions to keep your business visible.", mark: "03" },
  { name: "Insights", href: "/insights", label: "Track your progress", detail: "Keep an eye on profile completion, actions taken and workspace activity.", mark: "04" },
];

export default async function DashboardPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) redirect("/sign-in");
  const memberships = await sql`
    SELECT b.id, b.name, b.industry, b.website_url, b.email, b.phone, b.city, b.province, b.onboarding_status,
           p.primary_category, p.short_description, p.services, p.keywords
    FROM business_memberships m
    JOIN businesses b ON b.id = m.business_id
    LEFT JOIN business_profiles p ON p.business_id = b.id
    WHERE m.auth_user_id = ${session.user.id} AND m.status = 'active'
    ORDER BY m.created_at ASC
    LIMIT 1
  `;
  if (!memberships.length) redirect("/onboarding");
  const business = memberships[0];
  const profileFields = [business.name, business.industry, business.website_url, business.email, business.phone, business.city, business.province, business.primary_category, business.short_description, business.services?.length, business.keywords?.length];
  const completed = profileFields.filter(Boolean).length;
  const completion = Math.round((completed / profileFields.length) * 100);
  return <main className="workspace-shell">
    <header className="workspace-topbar"><Link href="/" className="workspace-brand">ekhaya<span>elevate</span></Link><div className="workspace-user"><span>{session.user.name || session.user.email}</span><SignOutButton /></div></header>
    <section className="workspace-welcome"><div><p className="workspace-eyebrow">MERCHANT WORKSPACE</p><h1>Good to see you, {session.user.name?.split(" ")[0] || "there"}.</h1><p>One workspace to strengthen your business visibility, turn interest into enquiries and build momentum.</p></div><div className="workspace-business"><span>YOUR BUSINESS</span><strong>{business.name}</strong><small>{business.industry}{business.city ? ` · ${business.city}` : ""}</small></div></section>
    <section className="workspace-progress"><div><span>Business profile setup</span><strong>{completion}% complete</strong></div><div className="workspace-progress-track"><i style={{width:`${completion}%`}} /></div><p>Complete your profile details to make your workspace recommendations more relevant.</p><Link href="/discover">Review profile <span>→</span></Link></section>
    <section className="workspace-modules"><div className="workspace-section-head"><div><p className="workspace-eyebrow">YOUR GROWTH WORKSPACE</p><h2>Choose where to begin</h2></div><span>4 connected modules</span></div><div className="workspace-module-grid">{modules.map((module)=><Link className="workspace-module" href={module.href} key={module.name}><span className="workspace-module-mark">{module.mark}</span><h3>{module.name}</h3><strong>{module.label}</strong><p>{module.detail}</p><span className="workspace-module-link">Open module ↗</span></Link>)}</div></section>
    <footer className="workspace-footer"><span>Ekhaya Elevate · Business visibility workspace</span><span>14-day free trial · R49/module or R199/month for all modules</span></footer>
  </main>;
}
