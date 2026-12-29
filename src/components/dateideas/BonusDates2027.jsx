import ApprovedCampaignLogo, {CampaignBrandStrip} from './ApprovedCampaignLogo';
import React, { useEffect, useState } from 'react';
import { CalendarHeart, LockKeyhole, Mail, Heart, RefreshCw } from 'lucide-react';

export default function BonusDates2027({track='overview',quarter=1}) {
  const [state,setState] = useState({status:'loading',ideas:[]});
  const [attempt,setAttempt] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    setState({status:'loading',ideas:[]});
    (async()=>{
      try {
        const response = await fetch('/api/bonus-dates-2027',{signal:controller.signal,cache:'no-store',credentials:'omit'});
        if (!response.ok) throw new Error('Unavailable');
        const data = await response.json();
        if (data.ok !== true || data.total !== 52 || !Array.isArray(data.ideas) || data.ideas.length !== data.released || data.ideas.length > 52) throw new Error('Invalid response');
        const weeks = new Set();
        for(const idea of data.ideas) {
          if(!Number.isInteger(idea.week)||idea.week<1||idea.week>52||weeks.has(idea.week)||typeof idea.title!=='string'||typeof idea.solo?.title!=='string'||!idea.solo.title.trim()||typeof idea.solo?.activity!=='string'||!idea.solo.activity.trim()) throw new Error('Invalid date');
          weeks.add(idea.week);
        }
        if(!controller.signal.aborted) setState({status:'ready',ideas:[...data.ideas].sort((a,b)=>a.week-b.week)});
      } catch {
        if(!controller.signal.aborted) setState({status:'error',ideas:[]});
      }
    })();
    return ()=>controller.abort();
  },[attempt]);
  const ready=state.status==='ready';
  const released=state.ideas.length;
  const weeks=new Map(state.ideas.map(idea=>[idea.week,idea]));
  return (
    <section aria-label="2027 date challenge" className="mb-10 overflow-hidden rounded-3xl border border-blue-200 bg-white shadow-lg">
      {track==='overview' && <><CampaignBrandStrip />
      <div className="bg-[#102454] px-5 py-8 text-white sm:p-10">
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-200"><CalendarHeart aria-hidden="true" size={20}/>2027 Challenge</div>
        <h2 id="bonus-dates-heading" className="mt-3 text-3xl font-bold sm:text-5xl">Two Ways to Date This Week</h2>
        <p className="mt-3 text-xl font-semibold">52 Dates in 52 Weeks · I DATE ME!</p>
        <p className="mt-2 text-base text-blue-100">52 Dates. 52 Weeks. 1 Year. Countless Memories.</p>
        <p className="mt-4 text-base text-white">Love. Grow. Evolve. Together.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a href="?section=subscribe" className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-5 py-3 font-bold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"><Mail size={20} aria-hidden="true"/> Subscribe free</a>
          <span className="text-sm text-blue-100">Subscribe Today. Discover Tomorrow.</span>
        </div>
      </div></>}
      <div className="p-5 sm:p-8">
        <h3 className="text-2xl font-bold text-[#102454]">Your year of connection</h3>
        <p className="mt-2 text-slate-700">Both weekly experiences are revealed together after their official social media announcement. Subscribe for the planned Sunday early-access email.</p>
        {state.status==='loading' && <p role="status" className="mt-5 text-slate-700">Checking the campaign calendar…</p>}
        {state.status==='error' && <div role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-slate-900"><p>The bonus calendar is temporarily unavailable. No unreleased dates are displayed.</p><button type="button" onClick={()=>setAttempt(x=>x+1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-400 px-4 py-2 font-semibold"><RefreshCw size={16} aria-hidden="true"/> Try again</button></div>}
        {ready && <>
          <div className="mt-6 flex items-center justify-between gap-3"><p className="font-semibold text-[#102454]">{released} of 52 weekly pairs revealed</p><span className="text-sm text-slate-600">{52-released} upcoming</span></div>
          <progress aria-label="Dates revealed" value={released} max={52} className="mt-2 h-3 w-full accent-red-700"/>
          {released===0 && <p className="mt-4 rounded-xl bg-blue-50 p-4 text-slate-800">The first public reveal is scheduled for Monday, January 4, 2027, subject to confirmed publication.</p>}
          {track!=='overview' && [track].map(track=>{
            const solo=track==='solo';
            return <section key={track} id={solo?'solo-date-list':'couples-date-list'} aria-labelledby={track+'-date-list-heading'} className="mt-8 overflow-hidden rounded-2xl border border-blue-200">
              <header className="flex items-center gap-4 bg-[#102454] p-4 text-white sm:p-6">
                <div className="flex shrink-0 items-center justify-center rounded-xl bg-white p-2"><ApprovedCampaignLogo brand={solo?'mymatchiq':'one2onelove'} compact /></div>
                <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-amber-200">{solo?'MyMatchIQ · I DATE ME!':'One2OneLove · Our Challenge'}</p><h3 id={track+'-date-list-heading'} className="mt-1 text-xl font-bold sm:text-2xl">{solo?'I DATE ME! Date List':'COUPLES Date List'}</h3><p className="mt-1 text-sm text-blue-100">{released} of 52 dates revealed</p></div>
              </header>
              <nav aria-label="Date list pages" className="flex flex-wrap gap-2 p-4">{[1,2,3,4].map(q=><a key={q} href={'?section='+track+'&quarter='+q} aria-current={q===quarter?'page':undefined} className={'rounded-lg border px-3 py-3 font-semibold '+(q===quarter?'bg-blue-900 text-white':'text-blue-900')}>Weeks {(q-1)*13+1}–{q*13}</a>)}</nav>
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({length:13},(_,i)=>(quarter-1)*13+i+1).map(week=>{
                  const idea=weeks.get(week);
                  return idea ? <article key={week} className="rounded-xl border border-blue-200 p-4">
                    <p className="flex items-center gap-2 text-sm font-bold text-red-700"><Heart size={16} aria-hidden="true"/> Week {week}</p>
                    <h4 className="mt-2 text-lg font-bold text-[#102454]">{solo?idea.solo.title:idea.title}</h4>
                    {solo?<p className="mt-2 text-slate-700">{idea.solo.activity}</p>:<>
                      {idea.content?.summary && <p className="mt-2 text-slate-700">{idea.content.summary}</p>}
                      <details className="mt-3"><summary className="cursor-pointer font-semibold text-blue-800">Date details</summary>
                        {idea.content?.duration && <p className="mt-2">Duration: {idea.content.duration}</p>}
                        {idea.content?.budget && <p>Budget: {idea.content.budget}</p>}
                        {idea.content?.steps?.length>0 && <ol className="mt-2 list-decimal space-y-1 pl-5">{idea.content.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>}
                        {idea.content?.conversation?.length>0 && <><h5 className="mt-2 font-bold">Conversation starters</h5><ul className="list-disc pl-5">{idea.content.conversation.map((item,i)=><li key={i}>{item}</li>)}</ul></>}
                        {idea.content?.affordableAlternative && <p className="mt-2">Affordable alternative: {idea.content.affordableAlternative}</p>}
                      </details>
                    </>}
                  </article>:<div key={week} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="flex items-center gap-2 text-sm font-semibold text-slate-700"><LockKeyhole size={16} aria-hidden="true"/> Week {week}</p><p className="mt-2 font-medium text-slate-600">{solo?'Mystery solo date':'Mystery couples date'}</p></div>;
                })}
              </div>
            </section>;
          })}
        </>}
        <p className="mt-6 font-semibold text-red-700">#TwoWaysToDate &nbsp; #52Dates52Weeks &nbsp; #IDateMe</p>
      </div>
    </section>
  );
}
