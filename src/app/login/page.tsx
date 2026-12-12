"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/elevate/api/auth/login/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Sign-in failed.");
      router.push("/dashboard/");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign-in failed.");
    } finally { setBusy(false); }
  }
  return <main className="auth-shell"><section className="auth-card">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">WELCOME BACK</p><h1>Sign in to your workspace</h1>
    <form onSubmit={submit}>
      <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>
      {message && <p role="alert" className="auth-error">{message}</p>}
      <button className="auth-button" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="auth-muted auth-bottom"><Link href="/forgot-password/">Forgot your password?</Link></p><p className="auth-muted auth-bottom">New to Elevate? <Link href="/register/">Create a merchant account</Link></p>
  </section></main>;
}
