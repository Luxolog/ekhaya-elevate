"use client";

import { FormEvent, useState } from "react";

type Draft = {
  id: string;
  contentType: string;
  title: string | null;
  body: string;
  channel: string | null;
  status: string;
  approvedAt: string | null;
  createdAt: string;
};

export default function ContentStudio({ businessId, initialDrafts }: { businessId: string; initialDrafts: Draft[] }) {
  const [drafts, setDrafts] = useState(initialDrafts);
  const [hasMore, setHasMore] = useState(initialDrafts.length >= 10);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [contentType, setContentType] = useState("social_post");
  const [channel, setChannel] = useState("instagram");
  const [brief, setBrief] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editedBody, setEditedBody] = useState("");

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/elevate/api/businesses/" + businessId + "/content/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType, channel, brief }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate a draft.");
      const draft = data.draft as Draft;
      setDrafts((current) => [draft, ...current].slice(0, 10));
      setBrief("");
      setMessage("Draft saved. Review it below before approving.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not generate a draft.");
    } finally {
      setBusy(false);
    }
  }

  async function loadOlderDrafts() {
    setLoadingHistory(true);
    try {
      const response = await fetch("/elevate/api/businesses/" + businessId + "/content/?limit=10&offset=" + drafts.length);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load draft history.");
      setDrafts((current) => [...current, ...(data.drafts as Draft[])]);
      setHasMore(Boolean(data.hasMore));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load draft history.");
    } finally {
      setLoadingHistory(false);
    }
  }

  async function saveDraft(draftId: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/elevate/api/businesses/" + businessId + "/content/" + draftId + "/", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: editedBody }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this draft.");
      setDrafts((current) => current.map((item) => item.id === draftId ? { ...item, body: data.draft.body, title: data.draft.title, status: data.draft.status, approvedAt: data.draft.approvedAt } : item));
      setEditingDraftId(null);
      setMessage(data.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save this draft.");
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(draftId: string, status: "approved" | "rejected") {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/elevate/api/businesses/" + businessId + "/content/" + draftId + "/", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update this draft.");
      setDrafts((current) => current.map((item) => item.id === draftId ? { ...item, status, approvedAt: data.draft.approvedAt } : item));
      setMessage(data.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update this draft.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="workspace-panel workspace-section">
      <div className="workspace-section-heading">
        <div><p className="workspace-kicker">AI-ASSISTED CONTENT</p><h2>Content studio</h2></div>
        <span className="workspace-muted">Drafts only · nothing publishes automatically</span>
      </div>
      <form className="content-studio-form" onSubmit={generate}>
        <label>What do you want to create?
          <select value={contentType} onChange={(event) => setContentType(event.target.value)}>
            <option value="social_post">Social media post</option>
            <option value="business_description">Business description</option>
            <option value="positioning_statement">Brand positioning statement</option>
            <option value="social_bio">Social media bio</option>
            <option value="seo_title">SEO page title</option>
            <option value="seo_description">SEO description</option>
            <option value="promotion">Promotional copy</option>
          </select>
        </label>
        <label>Where will it be used?
          <select value={channel} onChange={(event) => setChannel(event.target.value)}>
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="website">Website</option>
            <option value="google_business_profile">Google Business Profile</option>
          </select>
        </label>
        <label className="content-brief">Give the AI a brief<textarea value={brief} onChange={(event) => setBrief(event.target.value)} minLength={10} maxLength={1200} required rows={3} placeholder="Describe the audience, offer, message or result you want. Do not include claims you cannot substantiate." /></label>
        <button className="auth-button" type="submit" disabled={busy}>{busy ? "Working…" : "Generate draft"}</button>
      </form>
      {message && <p className="auth-message" role="status">{message}</p>}
      <div className="content-drafts">
        {drafts.length ? drafts.map((draft) => (
          <article className="content-draft" key={draft.id}>
            <div className="content-draft-heading"><div><strong>{draft.title || draft.contentType}</strong><small>{draft.channel || "Unassigned"} · {new Date(draft.createdAt).toLocaleDateString("en-ZA")}</small></div><span className={"content-status status-" + draft.status}>{draft.status === "approved" ? "Approved — not published" : draft.status}</span></div>
            {editingDraftId === draft.id ? (
              <div className="content-edit-form">
                <label htmlFor={"draft-body-" + draft.id}>Edit your draft</label>
                <textarea id={"draft-body-" + draft.id} value={editedBody} onChange={(event) => setEditedBody(event.target.value)} maxLength={10000} rows={6} />
                <div className="content-draft-actions">
                  <button type="button" onClick={() => saveDraft(draft.id)} disabled={busy || !editedBody.trim()}>{busy ? "Saving…" : "Save changes"}</button>
                  <button type="button" className="reject" onClick={() => setEditingDraftId(null)} disabled={busy}>Cancel</button>
                </div>
              </div>
            ) : <p>{draft.body}</p>}
            {draft.status !== "approved" && editingDraftId !== draft.id && <div className="content-draft-actions">
              <button type="button" onClick={() => { setEditingDraftId(draft.id); setEditedBody(draft.body); }} disabled={busy}>Edit draft</button>
              {draft.status === "draft" && <><button type="button" onClick={() => updateStatus(draft.id, "approved")} disabled={busy}>Approve draft</button><button type="button" className="reject" onClick={() => updateStatus(draft.id, "rejected")} disabled={busy}>Reject</button></>}
            </div>}
          </article>
        )) : <p className="workspace-muted">No content drafts yet. Add your AI provider settings to enable draft generation.</p>}
      </div>
      {hasMore && <button className="auth-button workspace-secondary" type="button" onClick={loadOlderDrafts} disabled={loadingHistory || busy}>{loadingHistory ? "Loading history…" : "Load older drafts"}</button>}
    </section>
  );
}
