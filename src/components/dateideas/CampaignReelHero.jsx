import React, {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {CampaignBrandStrip} from './ApprovedCampaignLogo';
import {LocalizedCampaignMedia} from '../home/LocalizedHomeCampaignHero';
import {LOCALIZED_HERO_COPY} from '../home/localized-campaign-copy.mjs';
import '../home/approved-home-campaign-hero.css';

const VIDEO = '/assets/campaign/52_dates_hero_optimized.mp4';
const POSTER = '/assets/campaign/52_dates_hero_poster.webp';

function EnglishCampaignReelHero({compact=false,language='en'}){
 const video = useRef(null);
 const [available,setAvailable] = useState(false);
 const [failed,setFailed] = useState(false);
 const [posterFailed,setPosterFailed] = useState(false);
 const [paused,setPaused] = useState(true);
 const [reduceMotion,setReduceMotion] = useState(true);
 const es=language==='es';
 useEffect(()=>{
  const query=window.matchMedia('(prefers-reduced-motion: reduce)');
  const sync=()=>{setReduceMotion(query.matches);if(query.matches)video.current?.pause();};
  sync();query.addEventListener('change',sync);
  return()=>query.removeEventListener('change',sync);
 },[]);
 useEffect(()=>{
  const c=new AbortController();
  // SPA fallbacks can return HTML with status 200; accept only an actual MP4.
  fetch(VIDEO,{method:'HEAD',signal:c.signal,cache:'no-cache'}).then(r=>{
   if(!c.signal.aborted)setAvailable(r.ok&&/^video\/mp4(?:;|$)/i.test(r.headers.get('content-type')||''));
  }).catch(()=>{});
  return()=>c.abort();
 },[]);
 const toggle=async()=>{
  const el=video.current;if(!el)return;
  if(!el.paused){el.pause();return;}
  try{await el.play();}catch{setPaused(true);}
 };
 const showVideo=available&&!failed;
 return <section aria-label={es?'Reto de 52 citas en 52 semanas':'52 Dates in 52 Weeks campaign'} className="overflow-hidden rounded-2xl bg-[#102454] text-white">
  <CampaignBrandStrip />
  <div className="px-4 pb-4 pt-6 text-center sm:px-8">
   <p className="text-sm font-bold uppercase tracking-wider text-amber-200">{es?'Reto 2027':'2027 Challenge'}</p>
   {compact?<h2 className="mt-2 text-3xl font-black sm:text-5xl">52 Dates in 52 Weeks</h2>:<h2 id="bonus-dates-heading" className="mt-2 text-3xl font-black sm:text-5xl">52 Dates in 52 Weeks</h2>}
   <p className="mt-2 text-lg text-blue-100">{es?'Dos maneras de disfrutar una cita':'Two Ways to Date This Week'}</p>
  </div>
  {showVideo?<div className="relative mx-auto w-full max-w-[1400px] bg-[#102454]">
   <video ref={video} autoPlay={!reduceMotion} muted loop playsInline preload="metadata" src={VIDEO} poster={posterFailed?undefined:POSTER} className="block aspect-video w-full object-contain" aria-label="52 Dates in 52 Weeks — One2OneLove and MyMatchIQ" onError={()=>{setFailed(true);setPaused(true);}} onPlay={()=>setPaused(false)} onPause={()=>setPaused(true)}/>
   <button type="button" onClick={toggle} className="absolute bottom-3 right-3 min-h-[44px] rounded-xl bg-slate-950/90 px-4 py-2 font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white" aria-label={paused?(es?'Reproducir video':'Play campaign video'):(es?'Pausar video':'Pause campaign video')}>{paused?(es?'Reproducir':'Play'):(es?'Pausar':'Pause')}</button>
  </div>:!posterFailed?<img src={POSTER} alt="52 Dates in 52 Weeks campaign artwork" className="mx-auto block w-full max-w-[1400px] object-contain" onError={()=>setPosterFailed(true)}/>:null}
  <div className="px-4 pb-7 pt-5 text-center sm:px-8">
   <nav aria-label={es?'Elige tu experiencia':'Choose your date experience'} className="mx-auto grid max-w-[780px] grid-cols-1 gap-3 sm:grid-cols-2">
    <Link to="/DateIdeas?section=couples" className="flex min-h-[48px] items-center justify-center rounded-xl bg-[#a91d35] px-5 py-3 text-lg font-bold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">{es?'Citas en pareja':'Couples Dating'}</Link>
    <Link to="/DateIdeas?section=solo" className="flex min-h-[48px] items-center justify-center rounded-xl bg-[#f4d38d] px-5 py-3 text-lg font-bold text-[#102454] hover:bg-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">I DATE ME! — {es?'Citas individuales':'Solo Dating'}</Link>
   </nav>
   <p className="mt-4 text-blue-100">{es?'52 citas. 52 semanas. Un año. Innumerables recuerdos.':'52 Dates. 52 Weeks. 1 Year. Countless Memories.'}</p>
   <p className="mt-2 font-semibold text-white">Love. Grow. Evolve. Together.</p>
   <Link to="/DateIdeas?section=subscribe" className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white px-5 py-2 font-bold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">{es?'Suscríbete gratis':'Subscribe free'}</Link>
   <p className="mt-2 text-sm text-blue-100">{es?'Suscríbete hoy. Descubre mañana.':'Subscribe Today. Discover Tomorrow.'}</p>
  </div>
 </section>;
}

const CAMPAIGN_PANEL_COPY={
 es:{ways:'Dos maneras de disfrutar una cita',memories:'52 citas. 52 semanas. Un año. Innumerables recuerdos.',motto:'Ama. Crece. Evoluciona. En compañía.',subscribe:'Suscríbete gratis',today:'Suscríbete hoy. Descubre mañana.'},
 fr:{ways:'Deux façons de vivre un rendez-vous cette semaine',memories:'52 rendez-vous. 52 semaines. Un an. D’innombrables souvenirs.',motto:'Aimer. Grandir. Évoluer. Ensemble.',subscribe:'Abonnez-vous gratuitement',today:'Abonnez-vous aujourd’hui. Découvrez demain.'},
 it:{ways:'Due modi per vivere un appuntamento questa settimana',memories:'52 appuntamenti. 52 settimane. Un anno. Innumerevoli ricordi.',motto:'Ama. Cresci. Evolvi. Insieme.',subscribe:'Iscriviti gratuitamente',today:'Iscriviti oggi. Scopri domani.'},
 de:{ways:'Zwei Möglichkeiten für ein Date in dieser Woche',memories:'52 Verabredungen. 52 Wochen. Ein Jahr. Unzählige Erinnerungen.',motto:'Lieben. Wachsen. Sich entwickeln. Gemeinsam.',subscribe:'Kostenlos abonnieren',today:'Heute abonnieren. Morgen entdecken.'}
};
function LocalizedDateIdeasHero({compact,language}){
 const copy=LOCALIZED_HERO_COPY[language],panel=CAMPAIGN_PANEL_COPY[language];
 return <section lang={language} aria-label={copy.heading} className="overflow-hidden rounded-2xl bg-[#102454] text-white">
  <CampaignBrandStrip />
  <div className="px-4 pb-4 pt-6 text-center sm:px-8">
   <p className="text-sm font-bold uppercase tracking-wider text-amber-200">{copy.challenge}</p>
   <h2 id={compact?undefined:'bonus-dates-heading'} className="mt-2 text-3xl font-black sm:text-5xl">{copy.title}</h2>
   <p className="mt-2 text-lg text-blue-100">{panel.ways}</p>
  </div>
  <div className="mx-auto w-full max-w-[1400px]"><LocalizedCampaignMedia language={language}/></div>
  <div className="px-4 pb-7 pt-5 text-center sm:px-8">
   <nav aria-label={copy.nav} className="mx-auto grid max-w-[780px] grid-cols-1 gap-3 sm:grid-cols-2">
    <Link to="/DateIdeas?section=couples" className="flex min-h-[48px] items-center justify-center rounded-xl bg-[#a91d35] px-5 py-3 text-lg font-bold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">{copy.couple}</Link>
    <Link to="/DateIdeas?section=solo" className="flex min-h-[48px] items-center justify-center rounded-xl bg-[#f4d38d] px-5 py-3 text-lg font-bold text-[#102454] hover:bg-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">{copy.solo}</Link>
   </nav>
   <p className="mt-4 text-blue-100">{panel.memories}</p>
   <p className="mt-2 font-semibold text-white">{panel.motto}</p>
   <Link to="/DateIdeas?section=subscribe" className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white px-5 py-2 font-bold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">{panel.subscribe}</Link>
   <p className="mt-2 text-sm text-blue-100">{panel.today}</p>
  </div>
 </section>;
}
export default function CampaignReelHero({compact=false,language='en'}){
 return LOCALIZED_HERO_COPY[language]?<LocalizedDateIdeasHero compact={compact} language={language}/>:<EnglishCampaignReelHero compact={compact} language="en"/>;
}
