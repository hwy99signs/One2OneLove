import template from './dashboard-template.js';
import spanish from './locale-es.js';
import {handleAdmin} from './admin-translations.js';
import bank from './word-bank-es.js';
import {PAIRS} from './ultimate-pairs-es.js';
import {attachGuestEngine} from './guest-engine-adapter.js';
import {handleAccount,getToken} from './shared-account-adapter.js';
import {spanishMultiplayer,spanishRankings} from './multiplayer-es.js';
const bankStats={counts:bank.levels.map(x=>x.length),total:bank.levels.reduce((n,x)=>n+x.length,0)+PAIRS.length,pairs:PAIRS.length};
const labels={...spanish,
preview:"Versión de prelanzamiento · Funciones en integración",
connectionPending:"Esta función se conectará al motor compartido antes del lanzamiento.",
selectMode:"Selecciona uno de los cuatro desafíos.",
guestRound:"Modo invitado: 10 acertijos, 60 segundos por acertijo.",
registerRequired:"El registro gratuito permite acceder a esta función.",
bankPending:"Ya puedes jugar como invitado en español.",
shareTitle:"¡Ponte a prueba con Alpha-Numberic!",
linkCopied:"Enlace copiado.",
benefit1:"Accede a todos los niveles de dificultad.",
benefit2:"Personaliza las partidas y guarda tu progreso.",
benefit3:"Participa en partidas multijugador y clasificaciones.",
rankPending:"Las clasificaciones en español se conectarán antes del lanzamiento.",
accountPending:"Usa una cuenta de prelanzamiento. La cuenta de producción permanece separada.",
flightPending:"La modalidad sin conexión se conectará al motor compartido antes del lanzamiento."
};
const headers={"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-robots-tag":"noindex, nofollow","x-content-type-options":"nosniff","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; worker-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
export default {async fetch(request,env){
const url=new URL(request.url);
if(url.pathname==="/api/es/rankings")return spanishRankings(request,env);
if(url.pathname==="/api/es/multiplayer")return multiplayerRoute(request,env);
if(["/api/account","/api/account/logout","/api/account/directory"].includes(url.pathname))return handleAccount(request,env);
if(url.pathname==="/intl-sw.js"&&request.method==="GET")return new Response(OFFLINE_SW,{headers:{"content-type":"application/javascript; charset=utf-8","cache-control":"no-store","service-worker-allowed":"/","x-content-type-options":"nosniff"}});
if(url.pathname==="/admin"||url.pathname==="/admin/")return handleAdmin(request,env,labels,bankStats,renderPage,headers);
if(!['GET','HEAD'].includes(request.method))return new Response("Método no permitido",{status:405});
if(url.pathname==="/health")return Response.json({status:"ok",stage:"prelaunch",build:"international-es-7.4",locale:"es",approvedArtwork:true,fullWidthTouchLayout:true,responsiveDialogs:true,gameEngineConnected:false,guestSoloConnected:true,accountServiceBound:!!env.SHARED_PRELAUNCH_ACCOUNTS,registeredSoloConfigured:true,localRankings:true,offlinePreparation:true,spanishOnlineRoomsConnected:!!env.SPANISH_PRELAUNCH_DB,spanishOnlineRankings:!!env.SPANISH_PRELAUNCH_DB,adminConnected:true,wordBankConnected:true,wordBankLoaded:true,wordCount:bankStats.total,ultimatePairs:bankStats.pairs,bilingualEditor:true,vocabularyReviewEditor:true},{headers:{"cache-control":"no-store","x-robots-tag":"noindex"}});
if(/^\/(admin|en|api\/admin)(\/|$)/i.test(url.pathname)||url.searchParams.get("lang")==="en")return new Response("Acceso restringido",{status:403,headers:{"cache-control":"no-store","x-robots-tag":"noindex"}});
if(url.pathname!=="/"&&url.pathname!=="/es")return new Response("No encontrado",{status:404});
const page=renderPage(labels);
return new Response(request.method==="HEAD"?null:page,{headers});
}};

function renderPage(locale){
const mobileLayout = `
/* Preserve artwork proportions, remove the desktop width cap on touch screens. */
@media (max-width:600px), (hover:none) and (pointer:coarse), (any-pointer:coarse) and (max-width:1200px) {
  main { width:100%; max-width:none; margin:0; }
}
html { -webkit-text-size-adjust:100%; text-size-adjust:100%; }
main.touch-full-width { width:100%; max-width:none; margin:0; }

/* Dialogs live outside main and must use the same responsive scale as the dashboard. */
html { --panel-width: min(94vw, 480px); --panel-unit: clamp(1px, .25vw, 1.2px); }
dialog#menuDialog, dialog#actionDialog {
 box-sizing:border-box; width:var(--panel-width); max-width:var(--panel-width);
 max-height:calc(100dvh - 24px); padding:calc(16 * var(--panel-unit));
 border-radius:calc(14 * var(--panel-unit)); overflow-y:auto; overscroll-behavior:contain;
 font-size:calc(16 * var(--panel-unit)); line-height:1.45;
}
#menuDialog h2,#actionDialog h2 { font-size:calc(22 * var(--panel-unit)); margin:0 0 calc(14 * var(--panel-unit)); }
#menuDialog button,#actionDialog button {
 box-sizing:border-box; display:block; width:100%; min-height:calc(48 * var(--panel-unit));
 padding:calc(12 * var(--panel-unit)); margin:calc(8 * var(--panel-unit)) 0;
 font-size:calc(16 * var(--panel-unit)); line-height:1.3; white-space:normal;
 text-align:center; overflow-wrap:anywhere;
}
#menuDialog button:not(#closeMenu) {text-align:left;padding-inline:calc(16 * var(--panel-unit));background:linear-gradient(160deg,#274777,#142a52);border-color:#527bae}
#closeMenu,#actionClose {background:#19253b;border-color:#586783}
#actionBody p {font-size:calc(15 * var(--panel-unit));line-height:1.5;margin:0 0 calc(10 * var(--panel-unit))}
#actionBody .intl-form {gap:calc(12 * var(--panel-unit));}
#actionBody .intl-form label {font-size:calc(15 * var(--panel-unit));gap:calc(6 * var(--panel-unit));}
#actionBody .intl-form input:not([type=checkbox]),#actionBody .intl-form select,#actionBody input[type=search] {
 font-size:calc(17 * var(--panel-unit)); min-height:calc(48 * var(--panel-unit));padding:calc(12 * var(--panel-unit));
}
#actionBody .intl-form input[type=checkbox]{width:calc(25 * var(--panel-unit));height:calc(25 * var(--panel-unit))}
#actionBody .intl-rank small {font-size:calc(14 * var(--panel-unit));}
#actionBody [role=status]:empty {display:none}
#actionBody button[type=submit]{background:linear-gradient(145deg,#237553,#164c3b);border-color:#5ab990}
@media (max-width:600px) { html { --panel-width:calc(100vw - 24px); --panel-unit:clamp(.9px,.25vw,1.2px); } }
@media (hover:none) and (pointer:coarse), (any-pointer:coarse) and (max-width:1200px) {
 html { --panel-width:calc(100vw - max(24px, 6vw)); --panel-unit:clamp(.9px,.25vw,3px); }
}
html.touch-panel-scale {--panel-width:94vw;--panel-unit:clamp(.9px,.25vw,3px)}
`;
const touchLayout = `<script>if(navigator.maxTouchPoints>0 && (innerWidth<=1200 || matchMedia('(pointer:coarse)').matches)){document.querySelector('main').classList.add('touch-full-width');document.documentElement.classList.add('touch-panel-scale');}</script>`;
return attachGuestEngine(template.replace("</style>",mobileLayout+"</style>").replace("</body>",touchLayout+"</body>").replace("__LOCALE_JSON__",JSON.stringify(locale).replace(/</g,"\\u003c")));

}

const OFFLINE_SW="const CACHE='alpha-intl-es-offline-v7';\nself.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));\nself.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));\nself.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname!=='/es'||u.search!=='?offline=1'||e.request.mode!=='navigate')return;e.respondWith((async()=>{try{return await fetch(e.request)}catch{const r=await caches.match(u.href,{cacheName:CACHE});return r||new Response('No se ha preparado el juego sin conexión.',{status:503})}})())});";

async function multiplayerRoute(request,env){
 const reply=(error,status)=>Response.json({error},{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
 if(request.method!=='POST')return reply('method',405);
 if(request.headers.get('Origin')!==new URL(request.url).origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return reply('forbidden',403);
 if(!env.SPANISH_PRELAUNCH_DB)return reply('unavailable',503);
 let raw,b;try{raw=await request.text();if(raw.length>8192)return reply('invalidRoom',413);b=JSON.parse(raw)}catch{return reply('invalidRoom',400)}
 if(!b||typeof b.action!=='string'||!['inviteInfo','me','directory','rooms','create','createText','redeemText','room','accept','decline','ready','suggestInvite','approveInvite','denyInvite','invite','start','cancel','begin','answer','hint','reveal','syncHistory','history'].includes(b.action))return reply('invalidRoom',400);
 const token=getToken(request);if(!token&&b.action!=='inviteInfo')return reply('sessionExpired',401);
 const headers=new Headers({'Content-Type':'application/json','Origin':new URL(request.url).origin});
 if(token)headers.set('Authorization','Bearer '+token);
 return spanishMultiplayer(new Request(request.url,{method:'POST',headers,body:raw}),env);
}
