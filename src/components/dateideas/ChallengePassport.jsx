import {campaignText} from './campaign-translations.mjs';
import { useEffect,useState } from 'react';
import CampaignMemoryBook from './CampaignMemoryBook';
import {ExperienceForm,JournalForm,PhotoForm,validatePassport} from './CampaignPassportActions';
import { LockKeyhole,Trophy,Compass,HeartHandshake,Mountain } from 'lucide-react';
const coupleAchievements=[{count:13,title:'Love Explorers',Icon:Compass},{count:26,title:'Connection Champions',Icon:HeartHandshake},{count:39,title:'Relationship Adventurers',Icon:Mountain},{count:52,title:'2027 Challenge Champions',Icon:Trophy}];
const soloAchievements=[{count:13,title:'Self-Love Explorer',Icon:Compass},{count:26,title:'Confidence Champion',Icon:HeartHandshake},{count:39,title:'Independent Adventurer',Icon:Mountain},{count:52,title:'I Date Me Ambassador',Icon:Trophy}];
export default function ChallengePassport({solo=false,view='progress',language='en'}){
 const t=(key,values)=>campaignText(key,language,values);
 const achievements=solo?soloAchievements:coupleAchievements;
 const headingId=solo?'solo-passport-heading':'passport-heading';
 const [state,setState]=useState({status:'loading',count:0,passport:null});
 useEffect(()=>{
  const controller=new AbortController();
  (async()=>{try{
   const r=await fetch(solo?'/api/bonus-campaign/solo/passport':'/api/bonus-campaign/passport',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
   if(!r.ok)throw Error('Locked');
   const body=validatePassport(await r.json());
   if(!body)throw Error('Invalid progress');
   if(!controller.signal.aborted)setState({status:'ready',count:body.completedWeeks,passport:body});
  }catch{if(!controller.signal.aborted)setState({status:'locked',count:0,passport:null});}})();
  return()=>controller.abort();
 },[solo]);
 const ready=state.status==='ready';
 return <section className="date-passport-panel mb-0 overflow-hidden rounded-3xl border border-blue-200 bg-white shadow-sm" aria-labelledby={headingId}>
  <header className="date-passport-header sr-only"><h2 id={headingId}>{solo?t("I DATE ME! Passport"):t("Our Challenge · COUPLE Passport")}</h2></header>
  <div className="campaign-content-padding">
   <nav aria-label={t("Passport pages")} className="date-passport-nav mb-3 flex flex-wrap gap-2">{[['progress','Progress'],['record','Record experience'],['album','Photo album'],['journal','Journal'],['memory-book','Memory book']].map(([key,label])=><a key={key} href={'?section='+(solo?'solo-passport':'couple-passport')+'&view='+key} aria-current={view===key?'page':undefined} className={'rounded-lg border px-3 py-3 font-semibold '+(view===key?'bg-blue-900 text-white':'text-blue-900')}>{t(label)}</a>)}</nav>
   {view==='progress' && <>   <div className="flex items-center justify-between gap-3"><h3 className="date-theme-heading text-2xl font-bold text-[#102454]">{ready?state.count+' / 52':'— / 52'}</h3><span className="font-medium text-slate-700">{t("Dates completed")}</span></div>
   <progress aria-label={t("Dates completed")} max={52} value={ready?state.count:0} className="date-theme-progress mt-3 h-3 w-full accent-red-700"/>
   {!ready&&<p role="status" className="date-theme-notice mt-4 flex items-center gap-2 rounded-xl bg-blue-50 p-4 text-slate-800"><LockKeyhole size={20} aria-hidden="true"/>{state.status==='loading'?t("Checking passport access…"):t("Personal passport access is not available yet. No progress has been recorded.")}</p>}
   <div className="mt-6 grid gap-3 sm:grid-cols-2">{achievements.map(({count,title,Icon})=><article key={count} className="date-passport-card rounded-xl border border-slate-200 p-4"><Icon size={28} className={ready&&state.count>=count?'date-theme-achieved':'text-slate-500'} aria-hidden="true"/><h4 className="mt-2 text-lg font-bold text-[#102454]">{t(title)}</h4><p className="text-slate-600">{t("{n} completed dates",{n:count})}</p><p className="mt-2 text-sm font-semibold">{ready&&state.count>=count?t("Achieved"):t("Locked")}</p></article>)}</div>
</>}
   {view==='record' && <>   <div className="date-passport-card mt-2 rounded-xl border border-slate-200 p-4"><h3 className="text-xl font-bold">{t("Record your date experience")}</h3><p className="mt-2 text-slate-700">{t("Record the actual date, your experience notes and an optional photo after completing an officially released activity. Photos are private by default; public featuring requires consent and moderation.")}</p><ExperienceForm solo={solo} passport={ready?state.passport:null} language={language} lockedLabel={t("Experience recording not activated")} onSaved={body=>setState({status:'ready',count:body.completedWeeks,passport:body})}/></div>
</>}
   {view==='album' && <>    <article className="date-passport-card rounded-xl border border-slate-200 p-4"><h3 className="text-xl font-bold">{solo?t("My Private Photo Album"):t("Our Private Photo Album")}</h3><p className="mt-2 text-slate-700">{t(solo?'Keep memories private. Planned photo formats: JPEG, PNG and WebP, up to 10 MB each. Public spotlight sharing requires separate consent from you and moderation.':'Keep memories private. Planned photo formats: JPEG, PNG and WebP, up to 10 MB each. Public spotlight sharing requires separate consent from both partners and moderation.')}</p><PhotoForm solo={solo} passport={ready?state.passport:null} language={language} lockedLabel={t("Photo uploads not activated")}/></article>
</>}
   {view==='journal' && <>    <article className="date-passport-card rounded-xl border border-slate-200 p-4"><h3 className="text-xl font-bold">{solo?t("My Private Journal"):t("Our Private Journal")}</h3><p className="mt-2 text-slate-700">{t("Record reflections and meaningful memories independently of the date completion count.")}</p><JournalForm solo={solo} enabled={ready} language={language} lockedLabel={t("Journal access not activated")}/></article>
</>}
   {view==='memory-book' && <>    <article className="date-passport-card rounded-xl border border-amber-300 p-4 sm:col-span-2"><p className="text-xs font-bold uppercase tracking-wider text-amber-800">{t("Premier · Planned benefit")}</p><h3 className="mt-2 text-xl font-bold">{solo?t("My Year in Memories"):t("Our Year in Memories")}</h3><p className="mt-2 text-slate-700">{t("Build a private annual memory book. Photos and journal entries are excluded unless you choose to include them.")}</p><CampaignMemoryBook solo={solo} passport={ready?state.passport:null} language={language} lockedLabel={t("Memory book not activated")}/></article>
</>}
  </div>
 </section>;
}
