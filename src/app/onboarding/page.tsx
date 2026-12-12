"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function OnboardingPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name:"", category:"", industry:"", description:"", positioningStatement:"", socialBio:"", seoTitle:"", seoDescription:"",
    servicesText:"", keywordsText:"", websiteUrl:"", logoUrl:"", email:"", phone:"",
    whatsapp:"", countryCode:"ZA", province:"", city:"", address:"", hasGoogleBusinessProfile:null as boolean|null,
    facebook:"", instagram:"", tiktok:"", linkedin:"",
  });
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  function update(key:string,value:string|boolean|null){setForm(old=>({...old,[key]:value}));}
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setMessage("");
    try{
      const {facebook,instagram,tiktok,linkedin,servicesText,keywordsText,...rest}=form;
      const list=(value:string)=>value.split(/[\n,]/).map(item=>item.trim()).filter(Boolean).slice(0,30);
      const response=await fetch("/elevate/api/businesses/",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...rest,services:list(servicesText),keywords:list(keywordsText),socialLinks:{facebook,instagram,tiktok,linkedin}})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save business profile.");
      router.push("/dashboard/");router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"Could not save business profile.");}
    finally{setBusy(false);}
  }
  return <main className="auth-shell"><section className="auth-card auth-dashboard">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link><p className="auth-eyebrow">MERCHANT ONBOARDING</p><h1>Tell us about your business</h1>
    <p className="auth-muted">You can start without a website or Google Business Profile. Add what you have now and update it later.</p>
    <form onSubmit={submit}>
      <label>Business name<input required minLength={2} maxLength={180} value={form.name} onChange={e=>update("name",e.target.value)} /></label>
      <label>Business category<input required value={form.category} onChange={e=>update("category",e.target.value)} placeholder="e.g. Hair salon, plumber, clothing" /></label>
      <label>Industry<input required value={form.industry} onChange={e=>update("industry",e.target.value)} placeholder="e.g. Beauty, construction, retail" /></label>
      <label>Business description<textarea value={form.description} onChange={e=>update("description",e.target.value)} rows={4} maxLength={3000} /></label>
      <label>Brand positioning statement<input value={form.positioningStatement} onChange={e=>update("positioningStatement",e.target.value)} maxLength={500} placeholder="What makes your business the right choice?" /></label>
      <label>Services offered<textarea value={form.servicesText} onChange={e=>update("servicesText",e.target.value)} rows={3} placeholder="List each service on a new line" /></label>
      <label>Search keywords<textarea value={form.keywordsText} onChange={e=>update("keywordsText",e.target.value)} rows={3} placeholder="Add the words customers use to find you" /></label>
      <label>Social media bio<textarea value={form.socialBio} onChange={e=>update("socialBio",e.target.value)} rows={2} maxLength={500} /></label>
      <label>SEO page title<input value={form.seoTitle} onChange={e=>update("seoTitle",e.target.value)} maxLength={70} /></label>
      <label>SEO description<textarea value={form.seoDescription} onChange={e=>update("seoDescription",e.target.value)} rows={2} maxLength={170} /></label>
      <label>Website (optional)<input type="url" value={form.websiteUrl} onChange={e=>update("websiteUrl",e.target.value)} placeholder="https://" /></label>
      <label>Business logo URL (optional)<input type="url" value={form.logoUrl} onChange={e=>update("logoUrl",e.target.value)} placeholder="https://your-domain.co.za/logo.png" /></label>
      <label>Business email<input type="email" value={form.email} onChange={e=>update("email",e.target.value)} /></label>
      <label>Phone<input value={form.phone} onChange={e=>update("phone",e.target.value)} /></label>
      <label>WhatsApp<input value={form.whatsapp} onChange={e=>update("whatsapp",e.target.value)} /></label>
      <label>Province<input value={form.province} onChange={e=>update("province",e.target.value)} /></label>
      <label>City / town<input value={form.city} onChange={e=>update("city",e.target.value)} /></label>
      <label>Physical address (optional)<input value={form.address} onChange={e=>update("address",e.target.value)} /></label>
      <label>Do you have a Google Business Profile?
        <select value={form.hasGoogleBusinessProfile===null?"":String(form.hasGoogleBusinessProfile)} onChange={e=>update("hasGoogleBusinessProfile",e.target.value===""?null:e.target.value==="true")}>
          <option value="">Not sure / prefer not to say</option><option value="true">Yes</option><option value="false">No</option>
        </select>
      </label>
      <label>Facebook page (optional)<input value={form.facebook} onChange={e=>update("facebook",e.target.value)} /></label>
      <label>Instagram profile (optional)<input value={form.instagram} onChange={e=>update("instagram",e.target.value)} /></label>
      <label>TikTok profile (optional)<input value={form.tiktok} onChange={e=>update("tiktok",e.target.value)} /></label>
      <label>LinkedIn page (optional)<input value={form.linkedin} onChange={e=>update("linkedin",e.target.value)} /></label>
      {message&&<p role="alert" className="auth-error">{message}</p>}
      <button className="auth-button" disabled={busy}>{busy?"Saving business…":"Save business and finish onboarding"}</button>
    </form>
  </section></main>;
}
