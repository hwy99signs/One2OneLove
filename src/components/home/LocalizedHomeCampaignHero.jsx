import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {HERO_SCENES,LOCALIZED_HERO_COPY} from './localized-campaign-copy.mjs';

function Letter({value,box,kind='title'}){
 const {x,y,width,font,color,rotate=0}=box;
 // Longer translations are fitted, never clipped or allowed over the people or logos.
 const length=Array.from(value).length;
 const average=kind==='presented'?0.56:kind==='challenge'?0.70:0.60;
 const fontSize=Math.min(font,Math.floor((width-6)/(Math.max(length,1)*average)));
 const stretch=Math.min(width-6,Math.round(fontSize*length*average));
 return <text x={x} y={y} textAnchor="middle" fill={color||'#fffdf7'} fontSize={fontSize} fontFamily={kind==='challenge'?'Arial, sans-serif':'Georgia, Times New Roman, serif'} fontWeight={kind==='presented'?'500':'700'} fontStyle={kind==='presented'?'italic':'normal'} transform={rotate?'rotate('+rotate+' '+x+' '+y+')':undefined} textLength={stretch} lengthAdjust={stretch?'spacingAndGlyphs':undefined} className={kind==='title'?'localized-campaign-title':undefined}>{value}</text>;
}
export function LocalizedCampaignMedia({language}){
 const copy=LOCALIZED_HERO_COPY[language];
 const [active,setActive]=useState(0);
 const [ready,setReady]=useState([]);
 const [paused,setPaused]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const listener=e=>{if(e.matches)setPaused(true);};
  motion.addEventListener('change',listener);return()=>motion.removeEventListener('change',listener);
 },[]);
 useEffect(()=>{
  if(paused||ready.length!==HERO_SCENES.length)return;
  const timer=window.setInterval(()=>setActive(n=>(n+1)%HERO_SCENES.length),3000);
  return()=>window.clearInterval(timer);
 },[paused,ready.length]);
 if(!copy)return null;
 return <div className="approved-home-campaign-media localized-campaign-media" data-active-scene={active+1} data-playing={!paused}>
   {HERO_SCENES.map((scene,index)=><div key={scene.id} className={'localized-campaign-scene'+(active===index?' is-active':'')} aria-hidden="true">
    <img src={scene.src} alt="" onLoad={()=>setReady(items=>items.includes(scene.id)?items:[...items,scene.id])} decoding="async"/>
    <svg className="localized-campaign-overlay" viewBox="0 0 1280 720" aria-hidden="true" focusable="false">
     <Letter value={copy.line1} box={scene.first}/>
     <Letter value={copy.line2} box={scene.second}/>
     <Letter value={copy.challenge} box={scene.challenge} kind="challenge"/>
     <Letter value={copy.presented} box={scene.presented} kind="presented"/>
    </svg>
   </div>)}
   {/* Owner directive (2026-12-29): the hero runs quietly — no
       play/pause control; the scenes rotate on their own. `paused`
       now only reflects the visitor's reduced-motion setting. */}
  </div>;
}

export default function LocalizedHomeCampaignHero({language}){
 const copy=LOCALIZED_HERO_COPY[language];
 if(!copy)return null;
 return <section lang={language} className="approved-home-campaign-hero localized-campaign-hero" aria-labelledby="approved-home-campaign-heading">
  <h2 id="approved-home-campaign-heading" className="sr-only">{copy.heading}</h2>
  <LocalizedCampaignMedia language={language}/>
  <nav aria-label={copy.nav} className="approved-home-campaign-actions">
   <Link className="approved-home-campaign-couple" to="/DateIdeas?section=couples">♡ {copy.couple}</Link>
   <Link className="approved-home-campaign-solo" aria-label={copy.soloLabel+' — '+copy.solo} to="/DateIdeas?section=solo">✦ {copy.solo}</Link>
   <Link className="approved-home-campaign-mailing" to="/DateIdeas?section=library">✉ {copy.mailing}</Link>
  </nav>
 </section>;
}
