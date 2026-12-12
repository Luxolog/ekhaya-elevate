"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

type Site = {
  id: string;
  name: string;
  domain: string;
  publicKey: string;
  status: string;
  views?: number;
  uniqueVisitors?: number;
  createdAt?: string;
};

export default function TrackingSitesManager({ businessId }: { businessId?: string }) {
  const [sites, setSites] = useState<Site[]>([]);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingSiteId, setUpdatingSiteId] = useState<string | null>(null);

  const loadSites = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/elevate/api/tracking/sites/" + (businessId ? "?businessId=" + encodeURIComponent(businessId) : ""), { cache: "no-store" });
      const data = await response.json();
      if (response.ok) setSites(data.sites || []);
      else setMessage(data.error || "Could not load tracking sites.");
    } catch {
      setMessage("Could not connect to Ekhaya Elevate.");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => { void loadSites(); }, [loadSites]);

  async function createSite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/elevate/api/tracking/sites/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, domain, ...(businessId ? { businessId } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "Could not add this website.");
        return;
      }
      setMessage("Tracking site created. Install the script only on a website you own or have permission to measure.");
      setName("");
      setDomain("");
      await loadSites();
    } catch {
      setMessage("Could not connect to Ekhaya Elevate.");
    } finally {
      setSaving(false);
    }
  }

  async function updateSiteStatus(site: Site) {
    const nextStatus = site.status === "active" ? "paused" : "active";
    setUpdatingSiteId(site.id);
    setMessage("");
    try {
      const response = await fetch("/elevate/api/tracking/sites/" + encodeURIComponent(site.id) + "/", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "Could not update tracking status.");
        return;
      }
      setMessage(nextStatus === "paused" ? "Tracking paused. New events from this site will be rejected." : "Tracking resumed. Events will be accepted when visitor consent is granted.");
      await loadSites();
    } catch {
      setMessage("Could not connect to Ekhaya Elevate.");
    } finally {
      setUpdatingSiteId(null);
    }
  }

  function snippet(site: Site) {
    return `<script async src="${window.location.origin}/elevate/track.js" data-site="${site.publicKey}"></script>`;
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Tracking snippet copied.");
    } catch {
      setMessage("Clipboard access was unavailable. Select and copy the snippet manually.");
    }
  }

  return <section className="workspace-panel workspace-section">
    <div className="workspace-section-heading">
      <div><p className="workspace-kicker">WEBSITE INTELLIGENCE</p><h2>Tracking sites</h2></div>
      <span className="workspace-muted">Consent-based visitor measurement</span>
    </div>
    <p className="workspace-muted">Add a prospect or merchant website. Real visitor analytics begin only after its owner authorises installation and visitors grant analytics consent. Public website checks and visitor tracking are separate services.</p>
    <form onSubmit={createSite} className="tracking-site-form">
      <label>Website or prospect name<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={180} placeholder="Example: Sample Guest House" /></label>
      <label>Website domain<input value={domain} onChange={(event) => setDomain(event.target.value)} required placeholder="example.co.za" /></label>
      <button className="auth-button" type="submit" disabled={saving}>{saving ? "Adding website…" : "Add tracking site"}</button>
    </form>
    {message && <p className="workspace-muted" role="status">{message}</p>}
    <div className="tracking-site-list">
      {loading ? <p className="workspace-muted">Loading tracking sites…</p> : sites.length ? sites.map((site) => <article className="tracking-site-card" key={site.id}>
        <div><strong>{site.name}</strong><span>{site.domain} · {site.status}</span></div>\n        <p>{site.views ?? 0} page views · {site.uniqueVisitors ?? 0} unique browsers in the last 30 days</p>
        <label>Install on the authorised website<textarea readOnly rows={2} value={snippet(site)} onFocus={(event) => event.currentTarget.select()} /></label>
        <div className="tracking-site-actions"><button className="auth-button workspace-secondary" type="button" onClick={() => void copy(snippet(site))}>Copy tracking snippet</button><button className="auth-button workspace-secondary" type="button" disabled={updatingSiteId === site.id} onClick={() => void updateSiteStatus(site)}>{updatingSiteId === site.id ? "Updating…" : site.status === "active" ? "Pause tracking" : "Resume tracking"}</button></div>
        {site.status === "paused" && <small>Tracking is paused. The collector will reject new events until tracking is resumed.</small>}
        <small>After adding the script, connect your website&apos;s consent banner to <code>window.EkhayaAnalyticsConsent.grant()</code> and <code>window.EkhayaAnalyticsConsent.revoke()</code>.</small>
      </article>) : <p className="workspace-muted">No tracking sites have been added yet.</p>}
    </div>
  </section>;
}
