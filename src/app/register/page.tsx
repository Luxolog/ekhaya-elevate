"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);

  async function resendVerification() {
    setResending(true);
    try {
      const response = await fetch("/elevate/api/auth/resend-verification/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not resend verification email.");
      setMessage(data.message);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not resend verification email."); }
    finally { setResending(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/elevate/api/auth/register/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, acceptTerms }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 503) setNeedsVerification(true);
        throw new Error(data.error || "Registration failed.");
      }
      setMessage(data.message); setSuccess(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Registration failed.");
    } finally { setBusy(false); }
  }

  return <main className="auth-shell"><section className="auth-card">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">YOUR BUSINESS DESERVES TO BE FOUND</p>
    <h1>Create your merchant account</h1>
    <p className="auth-muted">Start your 14-day trial. You do not need a website or Google Business Profile to register.</p>
    {success || needsVerification ? <div role="status" className="auth-message">{message}<p>{needsVerification ? "Your account has been created, but email delivery failed. Once SMTP is configured, use the button below to send a fresh verification link." : "Check your inbox and spam folder for the verification email."}</p><button type="button" className="auth-button auth-button-secondary" disabled={resending} onClick={resendVerification}>{resending ? "Sending…" : "Resend verification email"}</button><p>{message}</p><Link className="auth-button" href="/login/">Go to sign in</Link></div> : <form onSubmit={submit}>
      <label>Full name<input autoComplete="name" required minLength={2} maxLength={160} value={fullName} onChange={e=>setFullName(e.target.value)} /></label>
      <label>Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label>Password<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} /><small>Use at least 12 characters.</small></label>
      <label className="auth-check"><input type="checkbox" checked={acceptTerms} onChange={e=>setAcceptTerms(e.target.checked)} required /> I accept the Ekhaya Elevate terms and privacy notice.</label>
      {message && <p role="alert" className="auth-error">{message}</p>}
      <button className="auth-button" disabled={busy || !acceptTerms}>{busy ? "Creating account…" : "Create merchant account"}</button>
    </form>}
    <p className="auth-muted auth-bottom">Already registered? <Link href="/login/">Sign in</Link></p>
  </section></main>;
}
