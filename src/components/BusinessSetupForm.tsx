"use client";

import { FormEvent, useState } from "react";

type BusinessFormValues = { name: string; industry: string; email: string; phone: string; websiteUrl: string; province: string; city: string };
const emptyForm: BusinessFormValues = { name: "", industry: "", email: "", phone: "", websiteUrl: "", province: "", city: "" };

export default function BusinessSetupForm({ initial }: { initial?: BusinessFormValues }) {
  const [form, setForm] = useState<BusinessFormValues>(initial || emptyForm);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  function update(key: keyof BusinessFormValues, value: string) { setForm(current => ({ ...current, [key]: value })); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error || "Unable to save business details."); return; }
      window.location.assign("/dashboard");
    } catch { setMessage("Could not save your business details. Please try again."); }
    finally { setBusy(false); }
  }

  return <form onSubmit={submit}>
    <label>Business name<input required minLength={2} maxLength={180} value={form.name} onChange={e=>update("name",e.target.value)} /></label>
    <label>Industry or business type<input required minLength={2} maxLength={120} value={form.industry} onChange={e=>update("industry",e.target.value)} placeholder="e.g. Driving school, salon, retail" /></label>
    <label>Business contact email<input required type="email" value={form.email} onChange={e=>update("email",e.target.value)} /></label>
    <label>Phone or WhatsApp<input value={form.phone} onChange={e=>update("phone",e.target.value)} /></label>
    <label>Website (optional)<input type="url" value={form.websiteUrl} onChange={e=>update("websiteUrl",e.target.value)} placeholder="https://example.co.za" /></label>
    <label>Province<input value={form.province} onChange={e=>update("province",e.target.value)} placeholder="e.g. Gauteng" /></label>
    <label>City or town<input value={form.city} onChange={e=>update("city",e.target.value)} /></label>
    <button disabled={busy}>{busy ? "Saving business…" : initial ? "Save business details" : "Create business workspace"}</button>
    {message && <p role="alert">{message}</p>}
  </form>;
}
