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
      const data=await response.json();if(!response.ok)throw new Error(data.error||"We couldn't update your details. Please try again.");
      setMessage(data.message||"Your business details have been saved.");router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"We couldn't update your details. Please try again.");}
    finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="friendly-form">
    <section className="friendly-form-section">
      <div className="friendly-section-heading"><span>01</span><div><h2>Basic information</h2><p>Tell customers what your business does.</p></div></div>
      <div className="friendly-fields two">
        <label>Business name<input required value={form.name} onChange={e=>update("name",e.target.value)} placeholder="Your business name" /></label>
        <label>Business type<input required value={form.category} onChange={e=>update("category",e.target.value)} placeholder="e.g. Clothing shop, plumber, salon" /></label>
        <label>Industry<input required value={form.industry} onChange={e=>update("industry",e.target.value)} placeholder="e.g. Retail, beauty, construction" /></label>
        <label className="full">Describe your business<small>What do you sell or what service do you provide?</small><textarea rows={3} maxLength={3000} value={form.description} onChange={e=>update("description",e.target.value)} placeholder="A few sentences about your business" /></label>
        <label className="full">What makes your business special?<small>Why should customers choose you?</small><textarea rows={2} maxLength={500} value={form.positioningStatement} onChange={e=>update("positioningStatement",e.target.value)} placeholder="What do you do well or differently?" /></label>
        <label className="full">Products or services you offer<small>Add one item per line.</small><textarea rows={3} value={form.servicesText} onChange={e=>update("servicesText",e.target.value)} placeholder={"Product or service 1\nProduct or service 2"} /></label>
      </div>
    </section>
    <section className="friendly-form-section">
      <div className="friendly-section-heading"><span>02</span><div><h2>Help people find you</h2><p>Share your website and the words customers may search for.</p></div></div>
      <div className="friendly-fields two">
        <label className="full">What might customers search for?<small>Use everyday words related to your products, services or location.</small><textarea rows={2} value={form.keywordsText} onChange={e=>update("keywordsText",e.target.value)} placeholder="e.g. affordable gifts, car wash in Durban, handmade jewellery" /></label>
        <label>Website address<input type="url" value={form.websiteUrl} onChange={e=>update("websiteUrl",e.target.value)} placeholder="https://www.yourbusiness.co.za" /></label>
        <label>Business logo link<input type="url" value={form.logoUrl} onChange={e=>update("logoUrl",e.target.value)} placeholder="Paste a link to your logo" /></label>
        <label className="full">Do you have a Google Business Profile?<small>Your business listing on Google Maps and Search.</small><select value={form.hasGoogleBusinessProfile===null?"":String(form.hasGoogleBusinessProfile)} onChange={e=>update("hasGoogleBusinessProfile",e.target.value===""?null:e.target.value==="true")}><option value="">I'm not sure</option><option value="true">Yes</option><option value="false">No</option></select></label>
      </div>
    </section>
    <section className="friendly-form-section">
      <div className="friendly-section-heading"><span>03</span><div><h2>Contact details</h2><p>How can customers reach you?</p></div></div>
      <div className="friendly-fields two">
        <label>Business email<input type="email" value={form.email} onChange={e=>update("email",e.target.value)} placeholder="hello@yourbusiness.co.za" /></label>
        <label>Phone number<input value={form.phone} onChange={e=>update("phone",e.target.value)} placeholder="e.g. 031 123 4567" /></label>
        <label>WhatsApp number<input value={form.whatsapp} onChange={e=>update("whatsapp",e.target.value)} placeholder="e.g. 082 123 4567" /></label>
        <label>Province<select value={form.province} onChange={e=>update("province",e.target.value)}><option value="">Choose province</option>{["Eastern Cape","Free State","Gauteng","KwaZulu-Natal","Limpopo","Mpumalanga","Northern Cape","North West","Western Cape"].map(p=><option key={p}>{p}</option>)}</select></label>
        <label>Town or city<input value={form.city} onChange={e=>update("city",e.target.value)} placeholder="Your town or city" /></label>
        <label>Street address<input value={form.address} onChange={e=>update("address",e.target.value)} placeholder="Optional – if customers visit you" /></label>
      </div>
    </section>
    <section className="friendly-form-section">
      <div className="friendly-section-heading"><span>04</span><div><h2>Social media pages</h2><p>Add links to the pages your business already uses.</p></div></div>
      <div className="friendly-fields two">
        <label>Facebook page<input value={form.facebook} onChange={e=>update("facebook",e.target.value)} placeholder="Paste your Facebook page link" /></label>
        <label>Instagram page<input value={form.instagram} onChange={e=>update("instagram",e.target.value)} placeholder="Paste your Instagram profile link" /></label>
        <label>TikTok page<input value={form.tiktok} onChange={e=>update("tiktok",e.target.value)} placeholder="Paste your TikTok profile link" /></label>
        <label>LinkedIn page<input value={form.linkedin} onChange={e=>update("linkedin",e.target.value)} placeholder="Paste your LinkedIn page link" /></label>
        <label className="full">Short introduction for your social pages<small>A few words that describe your business.</small><textarea rows={2} maxLength={500} value={form.socialBio} onChange={e=>update("socialBio",e.target.value)} placeholder="A short introduction customers can understand" /></label>
      </div>
    </section>
    {message&&<p role="status" className="auth-message">{message}</p>}
    <div className="friendly-form-footer"><p>Your changes are saved to your private business profile. You can come back and update them at any time.</p><button className="auth-button" disabled={busy}>{busy?"Saving changes…":"Save my changes"}</button><Link className="auth-link" href="/dashboard/">Cancel and return to dashboard</Link></div>
  </form>;
}
