import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";

export default async function DashboardPage() {
  const session = await auth.getSession();
  if (!session?.user) redirect("/sign-in");
  return <main className="auth-shell"><section className="auth-card"><p className="auth-eyebrow">PRIVATE MERCHANT WORKSPACE</p><h1>Hello, {session.user.name || session.user.email}.</h1><p>Signed in successfully. Your business workspace will appear here after secure business onboarding and membership creation are connected.</p><form action="/api/auth/sign-out" method="post"><button type="submit">Sign out</button></form></section></main>;
}
