"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type BusinessForm = {
  id:string; name:string; category:string; industry:string; description:string; positioningStatement:string;
  socialBio:string; seoTitle:string; seoDescription:string; servicesText:string; keywordsText:string; websiteUrl:string; logoUrl:string;
  email:string; phone:string; whatsapp:string; province:string; city:string; address:string;
  hasGoogleBusinessProfile:boolean|null; facebook:string; instagram:string; tiktok:string; linkedin:string;
};

export default function EditBusinessForm({business}:{business:BusinessForm}) {
  const router=useRouter();
  const [form,setForm]=useState(business);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  function update(key:keyof BusinessForm,value:string|boolean|null){setForm(old=>({...old,[key]:value}));}
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setMessage("");
    try{
      const {id,facebook,instagram,tiktok,linkedin,servicesText,keywordsText,...fields}=form;
      const list=(value:string)=>value.split(/[\n,]/).map(item=>item.trim()).filter(Boolean).slice(0,30);
      const response=await fetch("/elevate/api/businesses/"+id+"/",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({...fields,services:list(servicesText),keywords:list(keywordsText),socialLinks:{facebook,instagram,tiktok,linkedin}})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not update business.");
      setMessage(data.message||"Business profile updated.");router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"Could not update business.");}
    finally{setBusy(false);}
  }
  return <form onSubmit={submit}>
    <label>Business name<input required value={form.name} onChange={e=>update("name",e.target.value)} /></label>
    <label>Category<input required value={form.category} onChange={e=>update("category",e.target.value)} /></label>
    <label>Industry<input required value={form.industry} onChange={e=>update("industry",e.target.value)} /></label>
    <label>Description<textarea rows={4} maxLength={3000} value={form.description} onChange={e=>update("description",e.target.value)} /></label>
    <label>Brand positioning statement<input maxLength={500} value={form.positioningStatement} onChange={e=>update("positioningStatement",e.target.value)} /></label>
    <label>Services offered<textarea rows={3} value={form.servicesText} onChange={e=>update("servicesText",e.target.value)} placeholder="One service per line" /></label>
    <label>Search keywords<textarea rows={3} value={form.keywordsText} onChange={e=>update("keywordsText",e.target.value)} placeholder="One keyword or phrase per line" /></label>
    <label>Social media bio<textarea rows={2} maxLength={500} value={form.socialBio} onChange={e=>update("socialBio",e.target.value)} /></label>
    <label>SEO page title<input maxLength={70} value={form.seoTitle} onChange={e=>update("seoTitle",e.target.value)} /></label>
    <label>SEO description<textarea rows={2} maxLength={170} value={form.seoDescription} onChange={e=>update("seoDescription",e.target.value)} /></label>
    <label>Website<input type="url" value={form.websiteUrl} onChange={e=>update("websiteUrl",e.target.value)} /></label>
    <label>Business logo URL<input type="url" value={form.logoUrl} onChange={e=>update("logoUrl",e.target.value)} placeholder="https://your-domain.co.za/logo.png" /></label>
    <label>Business email<input type="email" value={form.email} onChange={e=>update("email",e.target.value)} /></label>
    <label>Phone<input value={form.phone} onChange={e=>update("phone",e.target.value)} /></label>
    <label>WhatsApp<input value={form.whatsapp} onChange={e=>update("whatsapp",e.target.value)} /></label>
    <label>Province<input value={form.province} onChange={e=>update("province",e.target.value)} /></label>
    <label>City / town<input value={form.city} onChange={e=>update("city",e.target.value)} /></label>
    <label>Physical address<input value={form.address} onChange={e=>update("address",e.target.value)} /></label>
    <label>Google Business Profile<select value={form.hasGoogleBusinessProfile===null?"":String(form.hasGoogleBusinessProfile)} onChange={e=>update("hasGoogleBusinessProfile",e.target.value===""?null:e.target.value==="true")}><option value="">Not sure</option><option value="true">Yes</option><option value="false">No</option></select></label>
    <label>Facebook<input value={form.facebook} onChange={e=>update("facebook",e.target.value)} /></label>
    <label>Instagram<input value={form.instagram} onChange={e=>update("instagram",e.target.value)} /></label>
    <label>TikTok<input value={form.tiktok} onChange={e=>update("tiktok",e.target.value)} /></label>
    <label>LinkedIn<input value={form.linkedin} onChange={e=>update("linkedin",e.target.value)} /></label>
    {message&&<p role="status" className="auth-message">{message}</p>}
    <button className="auth-button" disabled={busy}>{busy?"Saving changes…":"Save business profile"}</button>
    <Link className="auth-link" href="/dashboard/">Cancel and return to dashboard</Link>
  </form>;
}
