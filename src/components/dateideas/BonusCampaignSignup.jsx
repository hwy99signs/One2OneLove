import {campaignText} from './campaign-translations.mjs';
import { useState } from 'react';
import { Mail, Loader2 } from 'lucide-react';
import { useLanguage } from '@/Layout';
const copyKeys={"title":"Subscribe Today. Discover Tomorrow.","body":"Join the free 2027 challenge email list for weekly bonus date ideas and planned Sunday early access.","name":"First name","email":"Email address","consent":"I agree to receive the weekly One2OneLove 2027 challenge email. I can unsubscribe at any time.","submit":"Join the free email list","pending":"Submitting…","success":"Your registration request was accepted. Prelaunch confirmation emails are disabled; your subscription is not confirmed.","error":"Registration is not available yet. No confirmation email has been sent.","invalid":"Enter a valid name and email and agree to receive the weekly challenge email.","privacy":"Privacy policy"};
export default function BonusCampaignSignup(){
 const {currentLanguage}=useLanguage();
 const lang=['en','es','fr','it','de'].includes(currentLanguage)?currentLanguage:'en', t=Object.fromEntries(Object.entries(copyKeys).map(([k,v])=>[k,campaignText(v,lang)]));
 const registrationSupported=['en','es'].includes(lang);
 const [name,setName]=useState(''),[email,setEmail]=useState(''),[consent,setConsent]=useState(false),[website,setWebsite]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(null);
 // Owner rule (2026-12-29): the join button stays inactive until ALL THREE
 // are present — a name, a valid-format email, and the I-agree box ticked.
 const nameOk=name.trim().length>=1&&name.trim().length<=80;
 const emailOk=email.trim().length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
 const ready=nameOk&&emailOk&&consent;
 async function submit(e){
  e.preventDefault();if(busy||!registrationSupported)return;setNotice(null);
  if(!name.trim()||name.trim().length>80||email.trim().length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())||!consent){setNotice({ok:false,text:t.invalid});return;}
  setBusy(true);
  try{
   const r=await fetch('/api/bonus-campaign/subscribe',{method:'POST',credentials:'omit',headers:{'content-type':'application/json'},body:JSON.stringify({firstName:name.trim(),email:email.trim(),language:lang,consent:true,consentVersion:'2027-weekly-v1',website})});
   const body=await r.json().catch(()=>null);
   if(!r.ok||body?.ok!==true||body?.state!=='prelaunch_pending_no_email')throw Error('Unavailable');
   setNotice({ok:true,text:t.success});setName('');setEmail('');setConsent(false);
  }catch{setNotice({ok:false,text:t.error});}finally{setBusy(false);}
 }
 return <section id="bonus-email-signup" aria-labelledby="bonus-signup-heading" className="mb-0 scroll-mt-24 rounded-3xl border border-blue-200 bg-white campaign-content-padding shadow-sm">
  <Mail className="text-red-700" size={30} aria-hidden="true"/>
  <h2 id="bonus-signup-heading" className="mt-3 text-2xl font-bold text-[#102454]">{t.title}</h2><p className="mt-2 text-slate-700">{t.body}</p>
  <form onSubmit={submit} className="mt-5 space-y-4">
   <div className="grid gap-4 sm:grid-cols-2">
    <label className="flex flex-col gap-1 font-semibold">{t.name}<input autoComplete="given-name" required maxLength={80} value={name} onChange={e=>setName(e.target.value)} disabled={busy} className="rounded-lg border border-slate-400 px-3 py-3 text-base"/></label>
    <label className="flex flex-col gap-1 font-semibold">{t.email}<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} disabled={busy} className="rounded-lg border border-slate-400 px-3 py-3 text-base"/></label>
   </div>
   <label className="flex items-start gap-3 text-slate-800"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy} className="mt-1 h-5 w-5 shrink-0 accent-red-700"/><span>{t.consent}</span></label>
   <div aria-hidden="true" className="absolute -left-[9999px]"><input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></div>
   <a href="/PrivacyPolicy" className="block text-sm font-semibold text-blue-800 underline">{t.privacy}</a>
   <button disabled={busy||!ready||!registrationSupported} className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-5 py-3 font-bold text-white disabled:opacity-50">{busy&&<Loader2 size={18} className="animate-spin"/>}{busy?t.pending:t.submit}</button>
   {!registrationSupported&&<p role="status" className="rounded-xl bg-amber-50 p-3 text-slate-800">{campaignText("Campaign email registration in this language is not available yet. No email will be sent.",lang)}</p>}
   {notice&&<p role="status" className={'rounded-xl border p-4 '+(notice.ok?'border-green-300 bg-green-50 text-green-900':'border-red-300 bg-red-50 text-red-900')}>{notice.text}</p>}
  </form>
 </section>;
}
