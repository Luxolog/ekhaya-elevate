import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login/");
  return <main className="auth-shell"><section className="auth-card auth-dashboard">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">MERCHANT WORKSPACE</p>
    <h1>Welcome, {user.fullName}</h1>
    <p className="auth-muted">Your merchant account is verified and your workspace is ready for business onboarding.</p>
    <div className="dashboard-status"><strong>Account status</strong><span>Verified and active</span><strong>Email</strong><span>{user.email}</span><strong>Next step</strong><span>Business onboarding is the next milestone.</span></div>
    <form action="/elevate/api/auth/logout/" method="post"><button className="auth-button auth-button-secondary">Sign out</button></form>
  </section></main>;
}
