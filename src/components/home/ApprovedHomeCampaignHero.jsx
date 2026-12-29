import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import './approved-home-campaign-hero.css';
import LocalizedHomeCampaignHero from './LocalizedHomeCampaignHero';
import {LOCALIZED_HERO_COPY} from './localized-campaign-copy.mjs';

const VIDEO='/assets/campaign/52_dates_hero_optimized.mp4';
const POSTER='/assets/campaign/52_dates_hero_poster.webp';
function EnglishHomeCampaignHero({language='en'}){
 const reel=useRef(null);
 const [media,setMedia]=useState({video:false,poster:false});
 const [paused,setPaused]=useState(true);
 const es=language==='es';
 useEffect(()=>{
  const controller=new AbortController();
  const check=async(url,type)=>{try{const r=await fetch(url,{method:'HEAD',signal:controller.signal,cache:'no-cache'});return r.ok&&(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()===type;}catch{return false;}};
  Promise.all([check(VIDEO,'video/mp4'),check(POSTER,'image/webp')]).then(([video,poster])=>{if(!controller.signal.aborted)setMedia({video,poster});});
  return()=>controller.abort();
 },[]);
 useEffect(()=>{
  const v=reel.current;if(!v)return;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  v.muted=true;
  if(!motion.matches)v.play().catch(()=>setPaused(true));
  const sync=e=>{if(e.matches)v.pause();};
  motion.addEventListener('change',sync);
  return()=>motion.removeEventListener('change',sync);
 },[media.video]);
 // Do not display an unapproved replacement when the master files are absent.
 if(!media.video&&!media.poster)return null;
 const toggle=()=>{const v=reel.current;if(!v)return;if(v.paused)v.play().catch(()=>setPaused(true));else v.pause();};
 return <section className="approved-home-campaign-hero" aria-labelledby="approved-home-campaign-heading">
  <h2 id="approved-home-campaign-heading" className="sr-only">52 Dates in 52 Weeks — 2027 Challenge, presented by One2OneLove and MyMatchIQ</h2>
  <div className="approved-home-campaign-media">
   {media.poster&&<img src={POSTER} alt="52 Dates in 52 Weeks, featuring solo and couples dates" onError={()=>setMedia(m=>({...m,poster:false}))}/>}
   {media.video&&<><video ref={reel} src={VIDEO} muted loop playsInline preload="metadata" poster={media.poster?POSTER:undefined} aria-hidden="true" onPlay={()=>setPaused(false)} onPause={()=>setPaused(true)} onError={()=>setMedia(m=>({...m,video:false}))}/>
   <button type="button" onClick={toggle} aria-label={paused?(es?'Reproducir presentación':'Play hero slideshow'):(es?'Pausar presentación':'Pause hero slideshow')}>{paused?(es?'▶ Reproducir':'▶ Play'):(es?'Ⅱ Pausar':'Ⅱ Pause')}</button></>}
  </div>
  <nav aria-label={es?'Elige tu experiencia':'Choose your dating experience'} className="approved-home-campaign-actions">
   <Link className="approved-home-campaign-couple" to="/DateIdeas?section=couples">♡ {es?'Citas en pareja':'Couples Dating'}</Link>
   <Link className="approved-home-campaign-solo" to="/DateIdeas?section=solo">✦ I DATE ME! — {es?'Citas individuales':'Solo Dating'}</Link>
  </nav>
 </section>;
}

// The approved English video and its original playback path are unchanged.
export default function ApprovedHomeCampaignHero({language='en'}){
 return LOCALIZED_HERO_COPY[language]?<LocalizedHomeCampaignHero language={language}/>:<EnglishHomeCampaignHero language="en"/>;
}
