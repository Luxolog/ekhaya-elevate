import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";

export default async function OnboardingPage() {
  const session = await auth.getSession();
  if (!session?.user) redirect("/sign-in");
  return <main className="auth-shell"><section className="auth-card"><p className="auth-eyebrow">STEP 1 OF SETUP</p><h1>Welcome to Ekhaya Elevate, {session.user.name || "merchant"}.</h1><p>Your account has been created. Business setup and tenant membership linking are the next onboarding milestone; this page does not yet create or claim a business record.</p><a className="auth-button-link" href="/dashboard">Continue to workspace</a></section></main>;
}
