"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export default function SignUpPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.signUp.email({ name, email, password });
      if (result.error) setMessage(result.error.message || "Unable to create account.");
      else if (result.data?.user && !result.data?.token) setMessage("Account created. Please check your inbox for a verification email, verify your address, then sign in to continue.");
      else window.location.assign("/onboarding");
    } catch {
      setMessage("Sign-up could not be completed. Please check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell"><section className="auth-card"><Link href="/" className="auth-brand">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">MERCHANT ACCESS</p><h1>Create your account</h1><p>Start setting up your business visibility workspace. Create your account and continue straight to business setup.</p><form onSubmit={submit}><label>Full name<input required autoComplete="name" value={name} onChange={e=>setName(e.target.value)} /></label><label>Business email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label><label>Password<input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} /></label><button disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>{message && <p role="alert">{message}</p>}</form><p className="auth-switch">Already registered? <Link href="/sign-in">Sign in</Link></p></section></main>;
}
