"use client";

import { useState } from "react";

type ApiResult = { error?: string; message?: string; challengeId?: string; expiresInSeconds?: number; authorised?: boolean };

export default function DeploymentControl() {
  const [approval, setApproval] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [authorised, setAuthorised] = useState(false);

  async function requestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/elevate/api/owner/deployment-control/request/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approval }),
      });
      const data = await response.json() as ApiResult;
      if (!response.ok) throw new Error(data.error || "Could not request a code.");
      setChallengeId(data.challengeId || ""); setMessage(data.message || "Code sent."); setApproval("");
    } catch (e) { setError(e instanceof Error ? e.message : "Request failed."); }
    finally { setBusy(false); }
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/elevate/api/owner/deployment-control/verify/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code }),
      });
      const data = await response.json() as ApiResult;
      if (!response.ok) throw new Error(data.error || "Verification failed.");
      setAuthorised(true); setMessage(data.message || "Approval verified."); setCode("");
    } catch (e) { setError(e instanceof Error ? e.message : "Verification failed."); }
    finally { setBusy(false); }
  }

  return <div className="owner-merchant" style={{ display: "grid", gap: 16 }}>
    <div><strong>Deployment authorisation</strong><p className="auth-muted">A protected owner-only approval gate for future deployments.</p></div>
    {authorised ? <div role="status"><strong>Approval verified</strong><p className="auth-muted">This one-time approval has been consumed and recorded. No deployment has been started.</p></div> :
      !challengeId ? <form onSubmit={requestCode} style={{ display: "grid", gap: 12 }}>
        <label htmlFor="deployment-approval">Enter the exact approval word</label>
        <input id="deployment-approval" autoComplete="off" value={approval} onChange={e=>setApproval(e.target.value)} placeholder="APPROVE" required />
        <button className="auth-button" type="submit" disabled={busy || approval !== "APPROVE"}>{busy ? "Sending…" : "Request one-time code"}</button>
      </form> : <form onSubmit={verifyCode} style={{ display: "grid", gap: 12 }}>
        <p className="auth-muted">A six-digit code has been sent to your configured owner email. It expires in 10 minutes and allows up to 5 attempts.</p>
        <label htmlFor="deployment-otp">One-time password</label>
        <input id="deployment-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value.replace(/\\D/g,"").slice(0,6))} placeholder="000000" required />
        <button className="auth-button" type="submit" disabled={busy || code.length !== 6}>{busy ? "Verifying…" : "Verify code"}</button>
      </form>}
    {message && <p role="status" className="auth-muted">{message}</p>}
    {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
    <p className="auth-muted">Verification does not automatically deploy. Deployment remains a separate, explicit action.</p>
  </div>;
}
