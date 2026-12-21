"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export default function VerifyEmailForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.emailOtp.verifyEmail({ email, otp });
      if (result.error) setMessage(result.error.message || "That code could not be verified. Check it and try again.");
      else window.location.assign("/elevate/sign-in/?verified=1");
    } catch {
      setMessage("Verification could not be completed. Request a new code and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
      setMessage(result.error ? (result.error.message || "Could not resend the code.") : "A new verification code has been requested. Check your inbox.");
    } catch {
      setMessage("Could not request a new code. Please try again shortly.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell"><section className="auth-card"><Link href="/" className="auth-brand">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">EMAIL VERIFICATION</p><h1>Verify your email</h1><p>Enter the one-time code sent to your email address to activate account access.</p><form onSubmit={verify}><label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label><label>Verification code<input required inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={otp} onChange={e=>setOtp(e.target.value.trim())} /></label><button disabled={busy}>{busy ? "Checking code…" : "Verify email"}</button>{message && <p role="status">{message}</p>}</form><button type="button" className="auth-button-link" disabled={busy} onClick={resend}>Resend verification code</button><p className="auth-switch">Already verified? <Link href="/sign-in">Sign in</Link></p></section></main>;
}
