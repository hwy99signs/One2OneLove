import {useEffect,useState} from 'react';
const ROOT='/api/bonus-campaign';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const words={
 en:['Checking Premier access…','Include private journal entries','Include private photographs','Your 2027 memory book','Completed dates','No recorded dates yet.','Journal entries','Photographs','Unable to load private memories.','No entries yet.','Week','Photo','Refresh book','Premier membership required.'],
 es:['Comprobando el acceso Premier…','Incluir entradas del diario privado','Incluir fotografías privadas','Tu libro de recuerdos de 2027','Citas completadas','Aún no hay citas registradas.','Entradas del diario','Fotografías','No se pudieron cargar los recuerdos privados.','Aún no hay entradas.','Semana','Foto','Actualizar libro','Se requiere una membresía Premier.'],
 fr:['Vérification de l’accès Premier…','Inclure les entrées du journal privé','Inclure les photos privées','Votre livre de souvenirs 2027','Rendez-vous terminés','Aucun rendez-vous enregistré.','Entrées du journal','Photographies','Impossible de charger les souvenirs privés.','Aucune entrée pour le moment.','Semaine','Photo','Actualiser le livre','Abonnement Premier requis.'],
 it:['Verifica dell’accesso Premier…','Includi le voci del diario privato','Includi le fotografie private','Il tuo libro dei ricordi 2027','Appuntamenti completati','Nessun appuntamento registrato.','Voci del diario','Fotografie','Impossibile caricare i ricordi privati.','Nessuna voce per ora.','Settimana','Foto','Aggiorna il libro','È richiesta l’iscrizione Premier.'],
 de:['Premier-Zugang wird geprüft…','Private Tagebucheinträge einbeziehen','Private Fotos einbeziehen','Dein Erinnerungsbuch 2027','Abgeschlossene Dates','Noch keine Dates erfasst.','Tagebucheinträge','Fotos','Private Erinnerungen konnten nicht geladen werden.','Noch keine Einträge.','Woche','Foto','Buch aktualisieren','Premier-Mitgliedschaft erforderlich.']
};
async function read(path,signal){const r=await fetch(ROOT+path,{credentials:'same-origin',cache:'no-store',signal});if(!r.ok)throw Error('Unavailable');const d=await r.json();if(d?.ok!==true)throw Error('Unavailable');return d}
export function canViewMemoryBook(d){return d?.ok===true&&d.available===true&&d.plan==='premier'&&Array.isArray(d.features)&&d.features.includes('digital_yearbook')}
function useOptionalEntries(path,enabled,kind,revision){
 const [result,setResult]=useState({state:'off',entries:[]});
 useEffect(()=>{const controller=new AbortController();if(!enabled){setResult({state:'off',entries:[]});return}setResult({state:'loading',entries:[]});
 (async()=>{try{const d=await read(path,controller.signal);const max=kind==='journal'?100:200;if(!Array.isArray(d.entries)||d.entries.length>max||d.entries.some(x=>!uuid.test(x.id)||(kind==='journal'?typeof x.heading!=='string'||typeof x.body!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.entryDate):!Number.isInteger(x.week)||x.week<1||x.week>52||!['image/jpeg','image/png','image/webp'].includes(x.mediaType))))throw Error('Invalid entries');if(!controller.signal.aborted)setResult({state:'ready',entries:d.entries})}catch{if(!controller.signal.aborted)setResult({state:'error',entries:[]})}})();return()=>controller.abort()},[path,enabled,kind,revision]);
 return result;
}
export default function CampaignMemoryBook({solo,passport,language='en',lockedLabel}){
 const c=words[language]||words.en,track=solo?'solo':'couples';
 const [access,setAccess]=useState('loading'),[journal,setJournal]=useState(false),[photos,setPhotos]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{const controller=new AbortController();setAccess('loading');setJournal(false);setPhotos(false);if(!passport){setAccess('locked');return}
 (async()=>{try{const d=await read('/membership/status',controller.signal);if(!controller.signal.aborted)setAccess(canViewMemoryBook(d)?'ready':'locked')}catch{if(!controller.signal.aborted)setAccess('locked')}})();return()=>controller.abort()},[passport,track,revision]);
 const ready=access==='ready'&&!!passport;
 const j=useOptionalEntries('/'+track+'/journal',ready&&journal,'journal',revision),p=useOptionalEntries('/'+track+'/photos',ready&&photos,'photo',revision);
 if(!ready)return access==='loading'?<p role="status" className="mt-3">{c[0]}</p>:<div className="mt-3"><button type="button" disabled className="rounded-lg bg-slate-200 px-4 py-3 font-semibold text-slate-600">{lockedLabel}</button><p className="mt-2 text-sm">{c[13]}</p></div>;
 const entries=[...passport.entries].sort((a,b)=>a.week-b.week);
 return <div className="mt-4 space-y-4">
  <div className="rounded-xl border border-slate-300 p-4">
   <label className="flex items-center gap-3 py-2"><input type="checkbox" checked={journal} onChange={e=>setJournal(e.target.checked)}/>{c[1]}</label>
   <label className="flex items-center gap-3 py-2"><input type="checkbox" checked={photos} onChange={e=>setPhotos(e.target.checked)}/>{c[2]}</label>
   <button type="button" onClick={()=>setRevision(v=>v+1)} className="mt-2 rounded-lg border px-3 py-2 font-semibold">{c[12]}</button>
  </div>
  <section className="rounded-xl border border-slate-300 p-4" aria-label={c[3]}><h4 className="text-xl font-bold">{c[3]}</h4><p className="mt-2">{passport.completedWeeks} / 52 · {c[4]}</p>
   <div className="mt-4 space-y-4">{entries.length?entries.map(e=><article key={e.week} className="border-t pt-3"><h5 className="font-semibold">{c[10]} {e.week} · {passport.availableWeeks.find(w=>w.week===e.week)?.title||e.experiencedOn}</h5><p className="text-sm">{e.experiencedOn}</p><p className="mt-2 whitespace-pre-wrap break-words">{e.notes}</p></article>):<p>{c[5]}</p>}</div>
   {journal&&<section className="mt-6 border-t pt-4"><h5 className="font-bold">{c[6]}</h5>{j.state==='loading'?<p role="status">{c[0]}</p>:j.state==='error'?<p role="alert">{c[8]}</p>:j.entries.length?j.entries.map(e=><article key={e.id} className="mt-3 rounded border p-3"><p className="text-sm">{e.entryDate}</p><h6 className="font-semibold break-words">{e.heading}</h6><p className="whitespace-pre-wrap break-words">{e.body}</p></article>):<p>{c[9]}</p>}</section>}
   {photos&&<section className="mt-6 border-t pt-4"><h5 className="font-bold">{c[7]}</h5>{p.state==='loading'?<p role="status">{c[0]}</p>:p.state==='error'?<p role="alert">{c[8]}</p>:p.entries.length?<div className="mt-3 grid gap-3 sm:grid-cols-2">{p.entries.map(e=><figure key={e.id}><img src={ROOT+'/'+track+'/photos/'+e.id} alt={c[11]+' · '+c[10]+' '+e.week} referrerPolicy="no-referrer" loading="lazy" className="w-full rounded object-contain"/><figcaption>{c[10]} {e.week}</figcaption></figure>)}</div>:<p>{c[9]}</p>}</section>}
  </section>
 </div>
}
