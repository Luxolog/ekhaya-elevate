"use client";
import { useState } from "react";

export default function CreateProspectReportButton({ prospectId }: { prospectId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/elevate/api/owner/prospects/" + prospectId + "/reports", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Report snapshot could not be created.");
      window.location.assign("/elevate/owner/prospects/" + prospectId + "/reports/" + data.report.id + "/");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Report snapshot could not be created.");
    } finally {
      setBusy(false);
    }
  }
  return <div><button className="auth-button" type="button" onClick={() => void create()} disabled={busy}>{busy ? "Saving report…" : "Generate and save new report"}</button>{error ? <p role="alert" className="workspace-error">{error}</p> : null}</div>;
}
