import ApprovedCampaignLogo from './ApprovedCampaignLogo';
import { useEffect,useState } from 'react';
import { LockKeyhole,Trophy,Compass,HeartHandshake,Mountain } from 'lucide-react';
const coupleAchievements=[{count:13,title:'Love Explorers',Icon:Compass},{count:26,title:'Connection Champions',Icon:HeartHandshake},{count:39,title:'Relationship Adventurers',Icon:Mountain},{count:52,title:'2027 Challenge Champions',Icon:Trophy}];
const soloAchievements=[{count:13,title:'Self-Love Explorer',Icon:Compass},{count:26,title:'Confidence Champion',Icon:HeartHandshake},{count:39,title:'Independent Adventurer',Icon:Mountain},{count:52,title:'I Date Me Ambassador',Icon:Trophy}];
export default function ChallengePassport({solo=false,view='progress'}){
 const achievements=solo?soloAchievements:coupleAchievements;
 const headingId=solo?'solo-passport-heading':'passport-heading';
 const [state,setState]=useState({status:'loading',count:0});
 useEffect(()=>{
  const controller=new AbortController();
  (async()=>{try{
   const r=await fetch(solo?'/api/bonus-campaign/solo/passport':'/api/bonus-campaign/passport',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
   if(!r.ok)throw Error('Locked');
   const body=await r.json();
   if(body.ok!==true||!Number.isInteger(body.completedWeeks)||body.completedWeeks<0||body.completedWeeks>52)throw Error('Invalid progress');
   if(!controller.signal.aborted)setState({status:'ready',count:body.completedWeeks});
  }catch{if(!controller.signal.aborted)setState({status:'locked',count:0});}})();
  return()=>controller.abort();
 },[solo]);
 const ready=state.status==='ready';
 return <section className="date-passport-panel mb-10 overflow-hidden rounded-3xl border border-blue-200 bg-white shadow-sm" aria-labelledby={headingId}>
  <header className="date-passport-header flex items-center gap-4 bg-[#102454] p-5 text-white sm:gap-6 sm:p-8">
   <div className="flex shrink-0 items-center justify-center rounded-xl bg-white p-2"><ApprovedCampaignLogo brand={solo?'mymatchiq':'one2onelove'} compact /></div>
   <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-amber-200">{solo?'2027 · MyMatchIQ':'2027 · One2OneLove'}</p><h2 id={headingId} className="mt-2 text-2xl font-bold sm:text-3xl">{solo?'I DATE ME! Passport':'Our Challenge · COUPLE Passport'}</h2><p className="date-passport-header-description mt-2 text-blue-100">{solo?'52 solo experiences. Four achievement milestones. One year of personal discovery.':'52 shared experiences. Four achievement milestones. One year of memories.'}</p></div>
  </header>
  <div className="p-5 sm:p-8">
   <nav aria-label="Passport pages" className="date-passport-nav mb-6 flex flex-wrap gap-2">{[['progress','Progress'],['record','Record experience'],['album','Photo album'],['journal','Journal'],['memory-book','Memory book']].map(([key,label])=><a key={key} href={'?section='+(solo?'solo-passport':'couple-passport')+'&view='+key} aria-current={view===key?'page':undefined} className={'rounded-lg border px-3 py-3 font-semibold '+(view===key?'bg-blue-900 text-white':'text-blue-900')}>{label}</a>)}</nav>
   {view==='progress' && <>   <div className="flex items-center justify-between gap-3"><h3 className="date-theme-heading text-2xl font-bold text-[#102454]">{ready?state.count+' / 52':'— / 52'}</h3><span className="font-medium text-slate-700">Dates completed</span></div>
   <progress aria-label="Dates completed" max={52} value={ready?state.count:0} className="date-theme-progress mt-3 h-3 w-full accent-red-700"/>
   {!ready&&<p role="status" className="date-theme-notice mt-4 flex items-center gap-2 rounded-xl bg-blue-50 p-4 text-slate-800"><LockKeyhole size={20} aria-hidden="true"/>{state.status==='loading'?'Checking passport access…':'Personal passport access is not available yet. No progress has been recorded.'}</p>}
   <div className="mt-6 grid gap-3 sm:grid-cols-2">{achievements.map(({count,title,Icon})=><article key={count} className="date-passport-card rounded-xl border border-slate-200 p-4"><Icon size={28} className={ready&&state.count>=count?'date-theme-achieved':'text-slate-500'} aria-hidden="true"/><h4 className="mt-2 text-lg font-bold text-[#102454]">{title}</h4><p className="text-slate-600">{count} completed dates</p><p className="mt-2 text-sm font-semibold">{ready&&state.count>=count?'Achieved':'Locked'}</p></article>)}</div>
</>}
   {view==='record' && <>   <div className="date-passport-card mt-6 rounded-xl border border-slate-200 p-4"><h3 className="text-xl font-bold">Record your date experience</h3><p className="mt-2 text-slate-700">Record the actual date, your experience notes and an optional photo after completing an officially released activity. Photos are private by default; public featuring requires consent and moderation.</p><button type="button" disabled className="mt-4 rounded-lg bg-slate-200 px-4 py-3 font-semibold text-slate-600">Experience recording not activated</button></div>
</>}
   {view==='album' && <>    <article className="date-passport-card rounded-xl border border-slate-200 p-4"><h3 className="text-xl font-bold">{solo?'My Private Photo Album':'Our Private Photo Album'}</h3><p className="mt-2 text-slate-700">Keep memories private. Planned photo formats: JPEG, PNG and WebP, up to 10 MB each. Public spotlight sharing requires separate consent{solo?' from you':' from both partners'} and moderation.</p><button type="button" disabled className="mt-4 rounded-lg bg-slate-200 px-4 py-3 font-semibold text-slate-600">Photo uploads not activated</button></article>
</>}
   {view==='journal' && <>    <article className="date-passport-card rounded-xl border border-slate-200 p-4"><h3 className="text-xl font-bold">{solo?'My Private Journal':'Our Private Journal'}</h3><p className="mt-2 text-slate-700">Record reflections and meaningful memories independently of the date completion count.</p><button type="button" disabled className="mt-4 rounded-lg bg-slate-200 px-4 py-3 font-semibold text-slate-600">Journal access not activated</button></article>
</>}
   {view==='memory-book' && <>    <article className="date-passport-card rounded-xl border border-amber-300 p-4 sm:col-span-2"><p className="text-xs font-bold uppercase tracking-wider text-amber-800">Premier · Planned benefit</p><h3 className="mt-2 text-xl font-bold">{solo?'My Year in Memories':'Our Year in Memories'}</h3><p className="mt-2 text-slate-700">Build a private annual memory book. Photos and journal entries are excluded unless you choose to include them.</p><button type="button" disabled className="mt-4 rounded-lg bg-slate-200 px-4 py-3 font-semibold text-slate-600">Memory book not activated</button></article>
</>}
  </div>
 </section>;
}
