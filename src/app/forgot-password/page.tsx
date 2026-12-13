"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/elevate/api/auth/forgot-password/", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not request a reset.");
      setMessage(data.message);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not request a reset."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><section className="auth-card"><Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">ACCOUNT SECURITY</p><h1>Reset your password</h1><p className="auth-muted">Enter the email address associated with your account.</p><form onSubmit={submit}><label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>{message && <p role="status" className="auth-message">{message}</p>}<button className="auth-button" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button></form><p className="auth-bottom"><Link href="/login/">Back to sign in</Link></p></section></main>;
}
