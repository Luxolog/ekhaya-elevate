"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) { setMessage("The passwords do not match."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/elevate/api/auth/reset-password/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Password reset failed.");
      setMessage(data.message);
      setTimeout(() => router.push("/login/"), 1200);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Password reset failed."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><section className="auth-card"><Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">ACCOUNT SECURITY</p><h1>Choose a new password</h1>{token ? <form onSubmit={submit}><label>New password<input type="password" autoComplete="new-password" required minLength={12} value={password} onChange={e=>setPassword(e.target.value)} /></label><label>Confirm new password<input type="password" autoComplete="new-password" required minLength={12} value={confirm} onChange={e=>setConfirm(e.target.value)} /></label>{message && <p role="status" className="auth-error">{message}</p>}<button className="auth-button" disabled={busy}>{busy ? "Updating…" : "Update password"}</button></form> : <p className="auth-error">The reset link is missing. Request a new password reset email.</p>}<p className="auth-bottom"><Link href="/login/">Back to sign in</Link></p></section></main>;
}


export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="auth-shell"><section className="auth-card">Loading password reset…</section></main>}><ResetPasswordForm /></Suspense>;
}
