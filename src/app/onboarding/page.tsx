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
      const data=await response.json();if(!response.ok)throw new Error(data.error||"We couldn't save your business details. Please check the form and try again.");
      router.push("/dashboard/");router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"We couldn't save your business details. Please try again.");}
    finally{setBusy(false);}
  }
  return <main className="auth-shell"><section className="auth-card auth-dashboard onboarding-card">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">LET'S SET UP YOUR WORKSPACE</p>
    <h1>Tell us about your business</h1>
    <p className="auth-muted">A few simple details help Elevate create more useful marketing for your business. You don't need a website or social media accounts to get started. You can skip anything marked optional and add it later.</p>
    <div className="onboarding-progress"><span>YOUR BUSINESS SETUP</span><span>About 3–5 minutes</span></div>
    <form onSubmit={submit} className="friendly-form">
      <section className="friendly-form-section">
        <div className="friendly-section-heading"><span>01</span><div><h2>Basic information</h2><p>First, tell us what your business does.</p></div></div>
        <div className="friendly-fields two">
          <label>Business name <em>Required</em><input required minLength={2} maxLength={180} value={form.name} onChange={e=>update("name",e.target.value)} placeholder="e.g. Ekhaya Scents" /></label>
          <label>What type of business is it? <em>Required</em><input required value={form.category} onChange={e=>update("category",e.target.value)} placeholder="e.g. Perfume shop, hair salon, plumbing" /></label>
          <label>Industry <em>Required</em><input required value={form.industry} onChange={e=>update("industry",e.target.value)} placeholder="e.g. Beauty, retail, construction" /></label>
          <label className="full">Describe your business <small>What do you sell or what service do you provide?</small><textarea value={form.description} onChange={e=>update("description",e.target.value)} rows={3} maxLength={3000} placeholder="Example: We make and sell home fragrances, perfumes and car diffusers." /></label>
          <label className="full">What makes your business special? <small>Why should customers choose you?</small><textarea value={form.positioningStatement} onChange={e=>update("positioningStatement",e.target.value)} rows={2} maxLength={500} placeholder="Example: Quality products, personal service and locally made fragrances." /></label>
          <label className="full">What products or services do you offer? <small>Add one item per line. You can include as many as you like.</small><textarea value={form.servicesText} onChange={e=>update("servicesText",e.target.value)} rows={3} placeholder={"Perfumes\nReed diffusers\nCar fragrances"} /></label>
        </div>
      </section>
      <section className="friendly-form-section">
        <div className="friendly-section-heading"><span>02</span><div><h2>How customers find you</h2><p>Help us understand the people you want to reach.</p></div></div>
        <div className="friendly-fields two">
          <label className="full">What words might customers search for? <small>Think of the words people type into Google when looking for what you offer.</small><textarea value={form.keywordsText} onChange={e=>update("keywordsText",e.target.value)} rows={2} placeholder="Example: perfumes in Pretoria, car air fresheners, gift sets" /></label>
          <label>Website address <em>Optional</em><input type="url" value={form.websiteUrl} onChange={e=>update("websiteUrl",e.target.value)} placeholder="https://www.yourbusiness.co.za" /></label>
          <label>Business logo link <em>Optional</em><input type="url" value={form.logoUrl} onChange={e=>update("logoUrl",e.target.value)} placeholder="Paste a link to your logo, if you have one" /></label>
          <label className="full">Do you have a Google Business Profile? <small>This is the business listing that can appear on Google Maps.</small><select value={form.hasGoogleBusinessProfile===null?"":String(form.hasGoogleBusinessProfile)} onChange={e=>update("hasGoogleBusinessProfile",e.target.value===""?null:e.target.value==="true")}><option value="">I'm not sure</option><option value="true">Yes, I have one</option><option value="false">No, I don't have one</option></select></label>
        </div>
      </section>
      <section className="friendly-form-section">
        <div className="friendly-section-heading"><span>03</span><div><h2>Contact details</h2><p>How can customers get in touch with your business?</p></div></div>
        <div className="friendly-fields two">
          <label>Business email <em>Optional</em><input type="email" value={form.email} onChange={e=>update("email",e.target.value)} placeholder="hello@yourbusiness.co.za" /></label>
          <label>Phone number <em>Optional</em><input value={form.phone} onChange={e=>update("phone",e.target.value)} placeholder="e.g. 012 345 6789" /></label>
          <label>WhatsApp number <em>Optional</em><input value={form.whatsapp} onChange={e=>update("whatsapp",e.target.value)} placeholder="e.g. 082 123 4567" /></label>
          <label>Province <em>Optional</em><select value={form.province} onChange={e=>update("province",e.target.value)}><option value="">Choose province</option>{["Eastern Cape","Free State","Gauteng","KwaZulu-Natal","Limpopo","Mpumalanga","Northern Cape","North West","Western Cape"].map(p=><option key={p}>{p}</option>)}</select></label>
          <label>Town or city <em>Optional</em><input value={form.city} onChange={e=>update("city",e.target.value)} placeholder="e.g. Pretoria, Durban, Mqanduli" /></label>
          <label>Street address <em>Optional</em><input value={form.address} onChange={e=>update("address",e.target.value)} placeholder="Only add this if customers visit you" /></label>
        </div>
      </section>
      <section className="friendly-form-section">
        <div className="friendly-section-heading"><span>04</span><div><h2>Your social media pages</h2><p>Add the pages you already use. Leave the rest blank.</p></div></div>
        <div className="friendly-fields two">
          <label>Facebook page <em>Optional</em><input value={form.facebook} onChange={e=>update("facebook",e.target.value)} placeholder="Paste your Facebook page link" /></label>
          <label>Instagram page <em>Optional</em><input value={form.instagram} onChange={e=>update("instagram",e.target.value)} placeholder="Paste your Instagram profile link" /></label>
          <label>TikTok page <em>Optional</em><input value={form.tiktok} onChange={e=>update("tiktok",e.target.value)} placeholder="Paste your TikTok profile link" /></label>
          <label>LinkedIn page <em>Optional</em><input value={form.linkedin} onChange={e=>update("linkedin",e.target.value)} placeholder="Paste your LinkedIn page link" /></label>
          <label className="full">A short introduction for your social pages <em>Optional</em><small>Write a short sentence about your business. We'll use it as a guide, not publish it.</small><textarea value={form.socialBio} onChange={e=>update("socialBio",e.target.value)} rows={2} maxLength={500} placeholder="Example: Thoughtful fragrances for your home, car and everyday moments." /></label>
        </div>
      </section>
      {message&&<p role="alert" className="auth-error">{message}</p>}
      <div className="friendly-form-footer"><p>You can update these details whenever you need to. Your information stays in your private workspace.</p><button className="auth-button" disabled={busy}>{busy?"Saving your details…":"Save and continue"}</button></div>
    </form>
  </section></main>;
}
