"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.signIn.email({ email, password });
      if (result.error) setMessage(result.error.message || "Sign-in failed.");
      else window.location.assign("/elevate/dashboard/");
    } catch {
      setMessage("Sign-in could not be completed. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell"><section className="auth-card"><Link href="/" className="auth-brand">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">MERCHANT WORKSPACE</p><h1>Welcome back</h1><p>Sign in to manage your business visibility.</p><form onSubmit={submit}><label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label><label>Password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} /></label><button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>{message && <p role="alert">{message}</p>}</form><p className="auth-switch">New to Elevate? <Link href="/sign-up">Create an account</Link></p></section></main>;
}
