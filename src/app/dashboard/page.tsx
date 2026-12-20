import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { sql } from "@/db";
import SignOutButton from "@/components/SignOutButton";

export default async function DashboardPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) redirect("/sign-in");
  const memberships = await sql`
    SELECT b.id, b.name, b.onboarding_status
    FROM business_memberships m
    JOIN businesses b ON b.id = m.business_id
    WHERE m.auth_user_id = ${session.user.id} AND m.status = 'active'
    ORDER BY m.created_at ASC
    LIMIT 1
  `;
  if (!memberships.length) redirect("/onboarding");
  const business = memberships[0];
  return <main className="auth-shell"><section className="auth-card"><p className="auth-eyebrow">PRIVATE MERCHANT WORKSPACE</p><h1>Welcome, {session.user.name || session.user.email}.</h1><p>Your business workspace is connected.</p><div><strong>{business.name}</strong><p>Profile status: {business.onboarding_status}</p></div><p>Next modules: business profile, evidence-based visibility audit, recommended actions and content workspace.</p><SignOutButton /></section></main>;
}
