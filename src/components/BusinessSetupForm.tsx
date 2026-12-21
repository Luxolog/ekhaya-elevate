"use client";

import { FormEvent, useState } from "react";

type BusinessFormValues = {
  name: string; industry: string; email: string; phone: string; websiteUrl: string;
  province: string; city: string; primaryCategory: string; shortDescription: string;
  servicesText: string; keywordsText: string; seoTitle: string; seoDescription: string; socialBio: string;
};
const emptyForm: BusinessFormValues = {
  name: "", industry: "", email: "", phone: "", websiteUrl: "", province: "", city: "",
  primaryCategory: "", shortDescription: "", servicesText: "", keywordsText: "",
  seoTitle: "", seoDescription: "", socialBio: ""
};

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
    <hr />
    <h2>Visibility profile</h2>
    <p>Add the information Discover uses to review your business profile and recommend improvements.</p>
    <label>Primary business category<input maxLength={120} value={form.primaryCategory} onChange={e=>update("primaryCategory",e.target.value)} placeholder="e.g. Driving school" /></label>
    <label>Short business description<textarea maxLength={1000} rows={4} value={form.shortDescription} onChange={e=>update("shortDescription",e.target.value)} placeholder="Who you serve, what you offer, and what makes your business useful." /></label>
    <label>Products or services <span>(one per line)</span><textarea rows={4} value={form.servicesText} onChange={e=>update("servicesText",e.target.value)} placeholder={"Driving lessons\nLearner licence preparation"} /></label>
    <label>Customer search keywords <span>(one per line)</span><textarea rows={3} value={form.keywordsText} onChange={e=>update("keywordsText",e.target.value)} placeholder={"driving school Centurion\nK53 lessons Gauteng"} /></label>
    <label>SEO page title<input maxLength={70} value={form.seoTitle} onChange={e=>update("seoTitle",e.target.value)} placeholder="Business name | Main service and area" /></label>
    <label>SEO description<textarea maxLength={170} rows={3} value={form.seoDescription} onChange={e=>update("seoDescription",e.target.value)} placeholder="A concise search result summary for your business." /></label>
    <label>Social profile bio<textarea rows={3} value={form.socialBio} onChange={e=>update("socialBio",e.target.value)} placeholder="A short, consistent business bio for social channels." /></label>
    <button disabled={busy}>{busy ? "Saving profile…" : initial ? "Save profile and review Discover" : "Create workspace and review Discover"}</button>
    {message && <p role="alert">{message}</p>}
  </form>;
}
