import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import BusinessSetupForm from "@/components/BusinessSetupForm";

export default async function OnboardingPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/sign-in");
  return <main className="auth-shell"><section className="auth-card"><p className="auth-eyebrow">STEP 1 OF SETUP</p><h1>Set up your business workspace</h1><p>Tell Elevate about your business. This creates your business profile, securely links your signed-in account as its owner and starts a 14-day trial.</p><BusinessSetupForm /></section></main>;
}
