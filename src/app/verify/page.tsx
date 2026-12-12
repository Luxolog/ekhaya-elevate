"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function VerifyPage() {
  const [message, setMessage] = useState("Verifying your email address…");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) { setMessage("This verification link is missing its token."); setFailed(true); return; }
    fetch("/elevate/api/auth/verify/", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }),
    }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Verification failed.");
      setMessage(data.message || "Email verified.");
    }).catch((error: unknown) => {
      setMessage(error instanceof Error ? error.message : "Verification failed.");
      setFailed(true);
    });
  }, []);
  return <main className="auth-shell"><section className="auth-card"><p className="auth-eyebrow">EKHAYA ELEVATE</p><h1>Email verification</h1><p role="status">{message}</p>{!failed && <Link className="auth-link" href="/login/">Continue to sign in</Link>}{failed && <Link className="auth-link" href="/register/">Back to registration</Link>}</section></main>;
}
