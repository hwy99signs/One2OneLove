import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,HeartHandshake,Loader2,MessageCircle,Plus,Send,Trash2} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useLanguage} from '@/Layout';

import {createCoachConversation,deleteCoachConversation,listCoachConversations,listCoachMessages,sendCoachMessage} from '@/lib/aiService';

// Amora re-activated 2026-12-19 (owner order: "Put her back"). She runs
// free on the browser guest identity — no sign-in, no Credit — so this
// page no longer carries the retired sign-in wall or Credit balance UI.
// Layout, persona and chat behavior are the pre-retirement ones.

const COPY={
 en:{eyebrow:'Meet Amora',title:'A warm relationship coach you can talk to naturally.',intro:'Talk through communication, conflict, boundaries, connection, expectations or something that is simply on your mind. Amora offers practical relationship reflection without pretending to replace therapy or professional care.',newChat:'New conversation',placeholder:'Talk to Amora…',send:'Send',empty:'Start a conversation with Amora.',privacy:'Private relationship reflection. Amora is not therapy, diagnosis or emergency support.',delete:'Delete conversation',confirm:'Delete this conversation?'},
 es:{eyebrow:'Conoce a Amora',title:'Una coach de relaciones cálida con quien puedes hablar naturalmente.',intro:'Habla sobre comunicación, conflictos, límites, conexión, expectativas o simplemente algo que tengas en mente. Amora ofrece reflexión práctica sin sustituir terapia ni atención profesional.',newChat:'Nueva conversación',placeholder:'Habla con Amora…',send:'Enviar',empty:'Inicia una conversación con Amora.',privacy:'Reflexión privada. Amora no es terapia, diagnóstico ni apoyo de emergencia.',delete:'Eliminar conversación',confirm:'¿Eliminar esta conversación?'},
 fr:{eyebrow:'Découvrez Amora',title:'Une coach relationnelle chaleureuse avec qui parler naturellement.',intro:'Parlez communication, conflit, limites, connexion, attentes ou simplement de ce qui vous préoccupe. Amora propose une réflexion pratique sans remplacer la thérapie ni les soins professionnels.',newChat:'Nouvelle conversation',placeholder:'Parlez à Amora…',send:'Envoyer',empty:'Commencez une conversation avec Amora.',privacy:'Réflexion relationnelle privée. Amora n’est ni thérapie, ni diagnostic, ni aide d’urgence.',delete:'Supprimer la conversation',confirm:'Supprimer cette conversation ?'},
 it:{eyebrow:'Conosci Amora',title:'Una coach relazionale calorosa con cui parlare naturalmente.',intro:'Parla di comunicazione, conflitti, confini, connessione, aspettative o semplicemente di ciò che hai in mente. Amora offre riflessione pratica senza sostituire terapia o assistenza professionale.',newChat:'Nuova conversazione',placeholder:'Parla con Amora…',send:'Invia',empty:'Inizia una conversazione con Amora.',privacy:'Riflessione privata. Amora non è terapia, diagnosi o supporto di emergenza.',delete:'Elimina conversazione',confirm:'Eliminare questa conversazione?'},
 de:{eyebrow:'Lerne Amora kennen',title:'Eine warmherzige Beziehungscoachin für natürliche Gespräche.',intro:'Sprich über Kommunikation, Konflikte, Grenzen, Verbindung, Erwartungen oder einfach das, was dich beschäftigt. Amora bietet praktische Beziehungsreflexion, ohne Therapie oder professionelle Hilfe zu ersetzen.',newChat:'Neues Gespräch',placeholder:'Mit Amora sprechen…',send:'Senden',empty:'Beginne ein Gespräch mit Amora.',privacy:'Private Beziehungsreflexion. Amora ist keine Therapie, Diagnose oder Notfallhilfe.',delete:'Gespräch löschen',confirm:'Dieses Gespräch löschen?'}
};

export default function Amora(){
 const {currentLanguage}=useLanguage(); const t=COPY[currentLanguage]||COPY.en;
 const [conversations,setConversations]=useState([]); const [activeId,setActiveId]=useState(null); const [messages,setMessages]=useState([]);
 const [draft,setDraft]=useState(''); const [responseLength,setResponseLength]=useState('short'); const [loading,setLoading]=useState(false); const [error,setError]=useState(''); const bottomRef=useRef(null);
 const active=useMemo(()=>conversations.find(x=>x.id===activeId)||null,[conversations,activeId]);
 const handleError=(e)=>{setError(e?.message||'Unable to complete that request.');};
 useEffect(()=>{
  let cancelled=false;(async()=>{try{const list=await listCoachConversations();if(cancelled)return;setConversations(list);if(list[0])setActiveId(v=>v||list[0].id);}catch(e){if(!cancelled)setError(e?.message||'Unable to load Amora.');}})();return()=>{cancelled=true};
 },[]);
 useEffect(()=>{if(!activeId)return;listCoachMessages(activeId).then(setMessages).catch(handleError);},[activeId]);
 useEffect(()=>{ bottomRef.current?.scrollIntoView({behavior:'smooth'}); },[messages]);

 async function newChat(){setLoading(true);setError('');try{const c=await createCoachConversation();setConversations(v=>[c,...v]);setActiveId(c.id);setMessages([]);}catch(e){handleError(e);}finally{setLoading(false);}}
 async function send(){const text=draft.trim();if(!text||loading)return;setLoading(true);setDraft('');setError('');try{let id=activeId;if(!id){const c=await createCoachConversation();setConversations(v=>[c,...v]);id=c.id;setActiveId(id);}const result=await sendCoachMessage(id,text,responseLength);setMessages(v=>[...v,result.userMessage,result.message]);}catch(e){setDraft(text);handleError(e);}finally{setLoading(false);}}
 async function remove(id){if(!id||!window.confirm(t.confirm))return;setLoading(true);try{await deleteCoachConversation(id);const next=conversations.filter(x=>x.id!==id);setConversations(next);setMessages([]);setActiveId(next[0]?.id||null);}catch(e){handleError(e);}finally{setLoading(false);}}

 return <main className="min-h-screen bg-[#120508] px-3 py-5 text-white sm:px-6 sm:py-8" style={{backgroundImage:'radial-gradient(circle at 12% 0%, #7f1d1d 0%, transparent 30%), radial-gradient(circle at 88% 12%, #4a044e 0%, transparent 28%)'}}>
  <section className="mx-auto max-w-[1400px]">
   <Link to="/Home" className="mb-4 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-white/75"><ArrowLeft className="h-4 w-4"/>Home</Link>
   <div className="grid gap-5 lg:grid-cols-[310px_1fr]">
    <aside className="rounded-[1.75rem] border border-rose-200/20 bg-black/35 p-5 shadow-xl backdrop-blur">
     <img src="/assets/amora-relationship-coach-official.webp" alt="Amora" className="mx-auto w-48 rounded-3xl border border-white/15"/>
     <p className="mt-5 text-xs font-black uppercase tracking-[.22em] text-rose-200">{t.eyebrow}</p><h1 className="mt-2 text-2xl font-black">{t.title}</h1><p className="mt-3 text-sm leading-6 text-white/70">{t.intro}</p>
     <button onClick={newChat} disabled={loading} className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-3 text-sm font-black hover:bg-white/15 disabled:opacity-50"><Plus className="h-4 w-4"/>{t.newChat}</button>
     <div className="mt-4 space-y-2">{conversations.slice(0,10).map(c=><div key={c.id} className={`flex items-center gap-2 rounded-xl pr-2 ${activeId===c.id?'bg-rose-500/25':'bg-white/[.05] hover:bg-white/10'}`}><button onClick={()=>setActiveId(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left"><span className="block truncate text-sm font-bold">{c.title}</span><span className="block truncate text-xs text-white/50">{c.last_message||''}</span></button><button onClick={()=>remove(c.id)} aria-label={t.delete} className="rounded-lg p-2 text-white/45 hover:bg-white/10 hover:text-white"><Trash2 className="h-4 w-4"/></button></div>)}</div>
    </aside>
    <section className="flex min-h-[72vh] flex-col overflow-hidden rounded-[1.75rem] border border-white/15 bg-black/35 shadow-2xl backdrop-blur">
     <div className="border-b border-white/10 px-5 py-4"><div className="flex items-center gap-3"><HeartHandshake className="h-6 w-6 text-rose-200"/><div><h2 className="font-black">{active?.title||t.eyebrow}</h2><p className="text-xs text-white/55">{t.privacy}</p></div></div></div>
     <div className="flex-1 space-y-4 overflow-y-auto p-5">{!messages.length&&<div className="mx-auto mt-20 max-w-[1400px] px-3 sm:px-5 text-center text-white/55"><MessageCircle className="mx-auto h-10 w-10 text-rose-300"/><p className="mt-3">{t.empty}</p></div>}{messages.map(m=><div key={m.id} className={`flex ${m.is_user||m.role==='user'?'justify-end':'justify-start'}`}><div className={`max-w-[86%] rounded-2xl px-4 py-3 text-sm leading-6 ${m.is_user||m.role==='user'?'bg-rose-600 text-white':'border border-white/10 bg-white/10 text-white/90'}`}>{m.text||m.content}</div></div>)}<div ref={bottomRef}/></div>
     {(error)&&<div className="mx-5 mb-3 rounded-xl border border-amber-200/25 bg-amber-950/25 p-3 text-sm text-amber-50">{error}</div>}
     <div className="border-t border-white/10 p-4">
      <div className="mb-3 flex flex-wrap gap-2" aria-label="Choose Amora response length">
       {[['short','Short','50–100 words'],['medium','Medium','150–250 words'],['long','Long','300–400 words']].map(([value,label,words])=><button key={value} type="button" onClick={()=>setResponseLength(value)} className={`rounded-xl border px-3 py-2 text-left text-xs font-black ${responseLength===value?'border-rose-300 bg-rose-500/25 text-white':'border-white/15 bg-white/5 text-white/65 hover:bg-white/10'}`}><span className="block">{label}</span><span className="block font-semibold opacity-70">{words}</span></button>)}
      </div>
      <div className="flex gap-3"><textarea value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}}} placeholder={t.placeholder} rows={2} className="min-h-[58px] flex-1 resize-none rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-white outline-none placeholder:text-white/35 focus:border-rose-300/50"/><button onClick={send} disabled={loading||!draft.trim()} className="grid w-14 place-items-center rounded-2xl bg-gradient-to-br from-rose-500 to-fuchsia-600 disabled:opacity-50">{loading?<Loader2 className="h-5 w-5 animate-spin"/>:<Send className="h-5 w-5"/>}</button></div><p className="mt-2 text-center text-[11px] text-white/40">Selected reply: {responseLength==='short'?'Short · 50–100 words':responseLength==='medium'?'Medium · 150–250 words':'Long · 300–400 words'}</p>
     </div>
    </section>
   </div>
  </section>
 </main>;
}
