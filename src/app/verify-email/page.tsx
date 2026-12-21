"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth/client";

function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email) { setMessage("Email address is missing. Please return to sign-up."); return; }
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.emailOtp.verifyEmail({ email, otp });
      if (result.error) setMessage(result.error.message || "That code could not be verified.");
      else window.location.assign("/onboarding");
    } catch {
      setMessage("Verification failed. Check the code and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!email) { setMessage("Email address is missing. Please return to sign-up."); return; }
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
      setMessage(result.error ? (result.error.message || "Could not resend the code.") : "A new verification code has been requested. Check your inbox.");
    } catch {
      setMessage("Could not resend the code. Please wait a moment and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell"><section className="auth-card"><Link href="/" className="auth-brand">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">ACCOUNT VERIFICATION</p><h1>Verify your email</h1><p>Enter the one-time code sent to {email || "your email address"}. Codes expire, so use the newest one.</p><form onSubmit={verify}><label>Verification code<input required inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={8} value={otp} onChange={e=>setOtp(e.target.value.trim())} /></label><button disabled={busy || !email}>{busy ? "Please wait…" : "Verify email"}</button>{message && <p role="status">{message}</p>}</form><button type="button" className="secondary-button" disabled={busy || !email} onClick={resend}>Resend verification code</button><p className="auth-switch"><Link href="/sign-in">Back to sign in</Link></p></section></main>;
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<main className="auth-shell"><section className="auth-card"><p>Loading verification…</p></section></main>}><VerifyEmailForm /></Suspense>;
}
