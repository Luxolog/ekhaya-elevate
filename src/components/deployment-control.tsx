"use client";

import { useState } from "react";

type ApiResult = { error?: string; message?: string; authorised?: boolean };

export default function DeploymentControl() {
  const [authority, setAuthority] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [authorised, setAuthorised] = useState(false);

  async function authorise(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/elevate/api/owner/deployment-control/authorize/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authority }),
      });
      const data = await response.json() as ApiResult;
      if (!response.ok) throw new Error(data.error || "Authorisation failed.");
      setAuthorised(true); setAuthority(""); setMessage(data.message || "Deployment authority accepted.");
    } catch (e) { setError(e instanceof Error ? e.message : "Authorisation failed."); }
    finally { setBusy(false); }
  }

  return <div className="owner-merchant" style={{ display: "grid", gap: 16 }}>
    <div><strong>Deployment authority</strong><p className="auth-muted">Only the authenticated account owner can authorise a deployment.</p></div>
    {authorised ? <div role="status"><strong>Authority accepted</strong><p className="auth-muted">The approval phrase was validated. No deployment has been started by this check.</p></div> :
      <form onSubmit={authorise} style={{ display: "grid", gap: 12 }}>
        <label htmlFor="deployment-authority">Enter your private deployment authority</label>
        <input id="deployment-authority" type="password" autoComplete="off" value={authority} onChange={e=>setAuthority(e.target.value)} placeholder="Private authority phrase" required />
        <button className="auth-button" type="submit" disabled={busy || !authority}>{busy ? "Checking…" : "Verify deployment authority"}</button>
      </form>}
    {message && <p role="status" className="auth-muted">{message}</p>}
    {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
    <p className="auth-muted">The authority phrase is checked on the server and is never returned to the browser or written to logs.</p>
  </div>;
}
