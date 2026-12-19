import {handleVocabulary} from './vocabulary-editor.js';
import english from './locale-en-admin.js';
const issuer='https://hidden-sun-baa9.cloudflareaccess.com';
const audience='a1b014a3b32e8f63e6ee89443682aa1b9301f6d0d9d8efd484d2f0cf9b865758';
const key='es-draft-v1';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const decode=s=>JSON.parse(new TextDecoder().decode(bytes(s)));
let jwks,expires=0;
export async function authorized(request){
 try{
 const token=request.headers.get('Cf-Access-Jwt-Assertion');if(!token||token.length>16000)return false;
 const parts=token.split('.');if(parts.length!==3)return false;
 const h=decode(parts[0]),p=decode(parts[1]),now=Math.floor(Date.now()/1000);
 if(h.alg!=='RS256'||typeof h.kid!=='string'||p.iss!==issuer||!Array.isArray(p.aud)||!p.aud.includes(audience)||!Number.isFinite(p.exp)||p.exp<=now||!Number.isFinite(p.iat)||p.iat>now+60||(p.nbf&&p.nbf>now)||typeof p.email!=='string'||!p.email)return false;
 if(!jwks||Date.now()>expires||!jwks.some(x=>x.kid===h.kid)){const r=await fetch(issuer+'/cdn-cgi/access/certs');if(!r.ok)return false;const data=await r.json();jwks=data.keys;expires=Date.now()+300000;}
 const jwk=jwks.find(x=>x.kid===h.kid&&x.kty==='RSA');if(!jwk)return false;
 const pub=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pub,bytes(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
 }catch{return false}
}
async function readDraft(env,labels){
 const saved=await env.TRANSLATION_DRAFTS.get(key,{type:'json'});
 const values={...labels};
 if(saved?.labels)for(const k of Object.keys(labels))if(typeof saved.labels[k]==='string')values[k]=saved.labels[k];
 return {labels:values,updatedAt:saved?.updatedAt||null};
}
function editorPage(draft,defaults,stats){
 const rows=Object.keys(defaults).map(k=>'<div class="entry" data-search="'+esc((k+' '+english[k]+' '+draft.labels[k]).toLowerCase())+'"><div class="key">'+esc(k)+'</div><div class="pair"><div><label>English reference</label><p lang="en">'+esc(english[k]||'English reference pending')+'</p></div><div><label for="field-'+esc(k)+'">Spanish · editable</label><textarea id="field-'+esc(k)+'" name="'+esc(k)+'" lang="es" maxlength="500" rows="3">'+esc(draft.labels[k])+'</textarea></div></div></div>').join('');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>International translation editor</title><style>*{box-sizing:border-box}body{margin:0;background:#080d1c;color:#ecf3ff;font:15px system-ui,sans-serif}main{max-width:1080px;margin:auto;padding:16px}header{border-bottom:1px solid #435575;padding-bottom:14px}h1{font-size:23px;margin:0 0 8px}p{line-height:1.45}small,.key{color:#b1c4df}a,button{display:inline-flex;align-items:center;min-height:42px;padding:9px 13px;border:1px solid #587cac;border-radius:8px;background:#172b49;color:#f4f7ff;text-decoration:none;font:inherit;cursor:pointer;margin:3px}a:focus-visible,button:focus-visible,textarea:focus-visible,input:focus-visible{outline:2px solid #8bdfff;outline-offset:2px}.controls{display:flex;flex-wrap:wrap;gap:5px}.stats,.entry{background:#101a30;border:1px solid #33435f;border-radius:10px;padding:12px;margin:10px 0}.key{font-size:12px;font-family:monospace;margin-bottom:8px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pair>div{min-width:0}label{display:block;font-weight:700;font-size:12px;color:#bbd4f3;margin-bottom:6px}p[lang=en]{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}textarea,input{width:100%;background:#080f21;border:1px solid #4b6589;color:white;border-radius:6px;padding:9px;font:inherit;resize:vertical;min-width:0}textarea{min-height:64px}.toolbar{position:sticky;top:0;z-index:5;padding:10px 0;background:#080d1c}.toolbar button{background:#176044}#status{min-height:20px;color:#a3e3cb}.entry[hidden]{display:none}@media(max-width:430px){main{padding:10px}.pair{gap:8px}textarea{font-size:14px}p[lang=en]{font-size:14px}}</style></head><body><main><header><h1>Alpha-Numberic International</h1><p>Owner-only bilingual translation editor. English is the reference; Spanish is editable. Changes are saved as a private prelaunch draft, not published.</p><div class="controls"><a href="/admin?view=vocabulary">Bilingual vocabulary review</a><a href="/admin?view=en">English interface preview</a><a href="/admin?view=es">Spanish interface preview</a><a href="/">Public Spanish interface</a><a href="/cdn-cgi/access/logout">Sign out</a></div></header><div class="stats"><strong>Spanish vocabulary:</strong> '+stats.total+' verified-format entries · '+stats.counts.join(' / ')+' by difficulty, plus '+stats.pairs+' two-word Ultimate puzzles (generated; language review pending). English word and clue glosses were not included in the source file. Use the bilingual vocabulary review to enter references and review Spanish entries.<p>Last saved: '+esc(draft.updatedAt||'Not saved yet')+'</p></div><div class="toolbar"><label for="search">Find a label in English or Spanish</label><input id="search" placeholder="e.g. Leaderboard / Clasificación"><button id="save">Save Spanish draft</button><button id="export">Export Spanish JSON</button><div id="status" role="status"></div></div><div id="entries">'+rows+'</div></main><script>const qs=s=>document.querySelector(s);const fields=()=>Object.fromEntries(Array.from(document.querySelectorAll("textarea[name]")).map(x=>[x.name,x.value]));qs("#search").addEventListener("input",e=>{const q=e.target.value.toLowerCase();document.querySelectorAll(".entry").forEach(x=>x.hidden=!x.dataset.search.includes(q))});qs("#save").onclick=async()=>{const b=qs("#save");b.disabled=true;qs("#status").textContent="Saving…";try{const r=await fetch("/admin",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(fields())});const j=await r.json();if(!r.ok)throw Error(j.error||"Save failed");qs("#status").textContent="Draft saved. Open Spanish interface preview to review your changes."}catch(e){qs("#status").textContent=e.message}finally{b.disabled=false}};qs("#export").onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(fields(),null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="locale-es-draft.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};</script></body></html>';
}
export async function handleAdmin(request,env,labels,stats,render,headers){
 if(!await authorized(request))return new Response('Administrator access required',{status:403,headers:{'cache-control':'no-store','x-robots-tag':'noindex'}});
 if(!env.TRANSLATION_DRAFTS)return new Response('Translation draft storage unavailable',{status:503,headers:{'cache-control':'no-store'}});
 const url=new URL(request.url);
 if(['vocabulary','vocabulary-export'].includes(url.searchParams.get('view')))return handleVocabulary(request,env,headers);
 if(request.method==='POST'){
  if(request.headers.get('Origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json'))return Response.json({error:'Invalid request'},{status:403});
  const body=await request.text();if(body.length>65000)return Response.json({error:'Draft too large'},{status:413});
  let data;try{data=JSON.parse(body)}catch{return Response.json({error:'Invalid JSON'},{status:400})}
  if(!data||Array.isArray(data)||typeof data!=='object'||Object.keys(data).length!==Object.keys(labels).length||Object.keys(labels).some(k=>typeof data[k]!=='string'||!data[k].trim()||data[k].length>500))return Response.json({error:'All labels must contain 1–500 characters.'},{status:400});
  const draft={labels:Object.fromEntries(Object.keys(labels).map(k=>[k,data[k]])),updatedAt:new Date().toISOString()};
  await env.TRANSLATION_DRAFTS.put('history/'+draft.updatedAt+'/'+crypto.randomUUID(),JSON.stringify(draft));
  await env.TRANSLATION_DRAFTS.put(key,JSON.stringify(draft));
  return Response.json({saved:true,updatedAt:draft.updatedAt},{headers:{'cache-control':'no-store'}});
 }
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 const draft=await readDraft(env,labels),v=url.searchParams.get('view');
 let html;
 if(v==='en'||v==='es'){
  html=render(v==='en'?english:draft.labels).replace('<html lang="es">','<html lang="'+v+'">').replace('<body>','<body><div style="max-width:500px;margin:auto;padding:8px;display:flex;gap:8px;flex-wrap:wrap;background:#101b32;color:#fff;font:13px Arial"><a style="color:#b4e5ff" href="/admin">← Translation editor</a><a style="color:#b4e5ff" href="/admin?view=en">English</a><a style="color:#b4e5ff" href="/admin?view=es">Español</a><span>Private draft preview</span></div>');
 }else html=editorPage(draft,labels,stats);
 return new Response(request.method==='HEAD'?null:html,{headers});
}
