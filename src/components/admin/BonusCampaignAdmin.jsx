import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, LockKeyhole, RefreshCw, ShieldCheck } from 'lucide-react';
import CampaignMembershipPreview from '../dateideas/CampaignMembershipPreview';
import CampaignStripeQa from './CampaignStripeQa';
import CampaignSandboxBillingReport from './CampaignSandboxBillingReport';

const tz='America/Chicago';
const time=new Intl.DateTimeFormat('en-US',{timeZone:tz,month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const monthName=new Intl.DateTimeFormat('en-US',{timeZone:tz,month:'long'});
const monthKey=new Intl.DateTimeFormat('en-CA',{timeZone:tz,month:'2-digit'});
const format=(value)=>value?time.format(new Date(value)):'Not recorded';
const fields=[['subscriber_release_at','Subscriber email'],['monday_flyer_at','Monday flyer'],['wednesday_flyer_at','Wednesday flyer'],['friday_flyer_at','Friday flyer'],['community_spotlight_at','Sunday spotlight']];
const readinessFields=[['planned_flyers','Planned flyers'],['approved_assets','Approved artwork'],['verified_accounts','Verified social accounts'],['verified_reveals','Verified Monday reveals'],['released_pairs','Released weekly pairs'],['approved_solo_dates','Approved solo activities']];
function PublicationReadiness({attempt}){
 const [state,setState]=useState({status:'loading',data:null});
 useEffect(()=>{
  const controller=new AbortController();
  setState({status:'loading',data:null});
  (async()=>{try{
   const r=await fetch('/api/admin/bonus-campaign/readiness',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
   if(!r.ok)throw Error('Readiness unavailable');
   const body=await r.json(),d=body.readiness;
   if(body.ok!==true||!d||readinessFields.some(([key])=>!Number.isSafeInteger(d[key])||d[key]<0)||d.planned_flyers!==156||d.approved_assets>156||d.verified_reveals>52||d.released_pairs>52||d.approved_solo_dates>52||['publication_paused','public_release_enabled','outbound_enabled'].some(key=>typeof d[key]!=='boolean'))throw Error('Invalid readiness');
   if(!controller.signal.aborted)setState({status:'ready',data:d});
  }catch{if(!controller.signal.aborted)setState({status:'locked',data:null});}})();
  return()=>controller.abort();
 },[attempt]);
 const d=state.data;
 return <section aria-labelledby="publication-readiness-heading" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
  <h3 id="publication-readiness-heading" className="text-xl font-bold">Publication readiness and emergency controls</h3>
  <p className="mt-2 text-sm text-slate-700">A scheduled post is not proof of publication. The Monday reveal requires approved artwork and matching evidence from the designated verified social account.</p>
  {state.status!=='ready'&&<p role="status" className="mt-4 rounded-xl bg-amber-50 p-4">{state.status==='loading'?'Checking protected readiness…':'Secure readiness service not connected. No verified counts or live control states are available.'}</p>}
  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{readinessFields.map(([key,label])=><article key={key} className="rounded-xl border border-slate-200 p-4"><p className="text-sm text-slate-600">{label}</p><p className="mt-1 text-2xl font-bold">{d?d[key]:'—'}</p></article>)}</div>
  <dl className="mt-5 space-y-2 text-sm">{[['publication_paused','Publication pause','Paused','Not paused'],['public_release_enabled','Website release','Enabled','Disabled'],['outbound_enabled','Outbound delivery','Enabled','Disabled']].map(([key,label,on,off])=><div key={key} className="flex justify-between gap-4 rounded-lg bg-slate-50 p-3"><dt>{label}</dt><dd className="font-semibold">{d?(d[key]?on:off):'Unverified'}</dd></div>)}</dl>
  <button type="button" disabled className="mt-4 rounded-lg bg-slate-200 px-4 py-3 font-semibold text-slate-700">Emergency control unavailable</button>
  <p className="mt-2 text-sm text-slate-600">Owner-authenticated control service and administrative activity audit integration required. No control operation is available from this view.</p>
 </section>;
}
export default function BonusCampaignAdmin(){
  const [state,setState]=useState({status:'loading',rows:[]});
  const [attempt,setAttempt]=useState(0);
  const [month,setMonth]=useState('all');
  const [search,setSearch]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    setState({status:'loading',rows:[]});
    (async()=>{
      try{
        const response=await fetch('/api/admin/bonus-campaign/schedule',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
        if(!response.ok){if(!controller.signal.aborted)setState({status:[401,403,428].includes(response.status)?'locked':'unavailable',rows:[]});return;}
        const body=await response.json();
        if(body.ok!==true||!Array.isArray(body.schedule)||body.schedule.length!==52)throw Error('Invalid schedule');
        const seen=new Set();
        for(const row of body.schedule){
          if(!Number.isInteger(row.week)||row.week<1||row.week>52||seen.has(row.week)||typeof row.title!=='string'||fields.some(([key])=>!Number.isFinite(Date.parse(row[key]))))throw Error('Invalid schedule');
          seen.add(row.week);
        }
        if(!controller.signal.aborted)setState({status:'ready',rows:[...body.schedule].sort((a,b)=>a.week-b.week)});
      }catch{if(!controller.signal.aborted)setState({status:'unavailable',rows:[]});}
    })();
    return()=>controller.abort();
  },[attempt]);
  const months=useMemo(()=>Array.from(new Map(state.rows.map(r=>[monthKey.format(new Date(r.monday_flyer_at)),monthName.format(new Date(r.monday_flyer_at))])).entries()),[state.rows]);
  const visible=state.rows.filter(r=>(month==='all'||monthKey.format(new Date(r.monday_flyer_at))===month)&&(!search.trim()||r.title.toLowerCase().includes(search.trim().toLowerCase())||String(r.week)===search.trim()));
  return <section aria-labelledby="campaign-admin-heading" className="space-y-5">
    <div className="rounded-2xl bg-[#102454] p-5 text-white sm:p-8">
      <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-200"><ShieldCheck size={18}/>Prelaunch • Confidential</p>
      <h2 id="campaign-admin-heading" className="mt-2 text-3xl font-bold">2027 Campaign Command Center</h2>
      <p className="mt-2 text-blue-100">52 Dates in 52 Weeks — approved campaign schedule</p>
      <p className="mt-3 text-sm">Read-only planning view. Sending and publication controls are disabled.</p>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[['Planned weeks',52],['Planned flyers',156],['Planned emails',52],['Released dates',state.status==='ready'?state.rows.filter(r=>r.published_at&&Date.parse(r.published_at)<=Date.now()).length:'—']].map(([label,value])=><div key={label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm font-semibold text-slate-600">{label}</p><p className="mt-1 text-3xl font-bold text-slate-900">{value}</p></div>)}
    </div>
    {state.status==='loading'&&<p role="status">Checking secure schedule access…</p>}
    <PublicationReadiness attempt={attempt} />
    <CampaignMembershipPreview admin />
    <CampaignStripeQa />
    <CampaignSandboxBillingReport attempt={attempt} />
    {(state.status==='locked'||state.status==='unavailable')&&<div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-5"><h3 className="flex items-center gap-2 text-lg font-bold"><LockKeyhole size={20}/>Schedule protected</h3><p className="mt-2">{state.status==='locked'?'Administrator authorization is required.':'The secure schedule service is not available. No confidential date titles have been loaded.'}</p><button type="button" onClick={()=>setAttempt(x=>x+1)} className="mt-4 flex items-center gap-2 rounded-lg border border-slate-400 px-4 py-2 font-semibold"><RefreshCw size={16}/>Retry</button></div>}
    {state.status==='ready'&&<div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <h3 className="flex items-center gap-2 text-xl font-bold"><CalendarDays size={20}/>Official campaign calendar</h3>
      <p className="mt-2 text-sm text-slate-600">All dates and times displayed in Central Time (America/Chicago). Scheduled times do not indicate successful publication.</p>
      <div className="my-5 flex flex-wrap gap-3"><label className="flex flex-col gap-1 font-medium">Month<select value={month} onChange={e=>setMonth(e.target.value)} className="rounded-lg border border-slate-300 p-2"><option value="all">All months</option>{months.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label className="flex flex-1 flex-col gap-1 font-medium">Search title or week<input value={search} onChange={e=>setSearch(e.target.value)} className="min-w-0 rounded-lg border border-slate-300 p-2" placeholder="Search approved dates"/></label><button onClick={()=>setAttempt(x=>x+1)} className="self-end rounded-lg border border-slate-300 px-4 py-2 font-semibold">Refresh</button></div>
      <p className="mb-3 text-sm text-slate-600">{visible.length} of 52 weeks</p>
      {visible.length===0&&<p>No matching weeks.</p>}
      <div className="space-y-3">{visible.map(row=><details key={row.week} className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer font-bold">Week {row.week} · {row.title}<span className="ml-2 text-sm font-medium text-slate-600">{row.published_at&&Date.parse(row.published_at)<=Date.now()?'Released':row.social_verified_at?'Social verified; awaiting release':'Awaiting publication'}</span></summary><dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([key,label])=><div key={key} className="rounded-lg bg-slate-50 p-3"><dt className="text-sm font-semibold text-slate-600">{label}</dt><dd className="mt-1 font-medium">{format(row[key])}</dd></div>)}<div className="rounded-lg bg-slate-50 p-3"><dt className="text-sm font-semibold">Confirmed publication</dt><dd>{format(row.published_at)}</dd></div></dl></details>)}</div>
    </div>}
  </section>;
}
