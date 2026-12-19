import template from './dashboard-template.js';
import spanish from './locale-es.js';
import {handleAdmin} from './admin-translations.js';
import bank from './word-bank-es.js';
import {PAIRS} from './ultimate-pairs-es.js';
import {attachGuestEngine} from './guest-engine-adapter.js';
import {handleAccount} from './shared-account-adapter.js';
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
if(["/api/account","/api/account/logout","/api/account/directory"].includes(url.pathname))return handleAccount(request,env);
if(url.pathname==="/intl-sw.js"&&request.method==="GET")return new Response(OFFLINE_SW,{headers:{"content-type":"application/javascript; charset=utf-8","cache-control":"no-store","service-worker-allowed":"/","x-content-type-options":"nosniff"}});
if(url.pathname==="/admin"||url.pathname==="/admin/")return handleAdmin(request,env,labels,bankStats,renderPage,headers);
if(!['GET','HEAD'].includes(request.method))return new Response("Método no permitido",{status:405});
if(url.pathname==="/health")return Response.json({status:"ok",stage:"prelaunch",build:"international-es-5",locale:"es",approvedArtwork:true,fullWidthTouchLayout:true,gameEngineConnected:false,guestSoloConnected:true,accountServiceBound:!!env.SHARED_PRELAUNCH_ACCOUNTS,registeredSoloConfigured:true,localRankings:true,offlinePreparation:true,spanishOnlineRoomsConnected:false,adminConnected:true,wordBankConnected:true,wordBankLoaded:true,wordCount:bankStats.total,ultimatePairs:bankStats.pairs,bilingualEditor:true},{headers:{"cache-control":"no-store","x-robots-tag":"noindex"}});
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
`;
const touchLayout = `<script>if(navigator.maxTouchPoints>0 && (innerWidth<=1200 || matchMedia('(pointer:coarse)').matches)){document.querySelector('main').classList.add('touch-full-width');}</script>`;
return attachGuestEngine(template.replace("</style>",mobileLayout+"</style>").replace("</body>",touchLayout+"</body>").replace("__LOCALE_JSON__",JSON.stringify(locale).replace(/</g,"\\u003c")));

}

const OFFLINE_SW="const CACHE='alpha-intl-es-offline-v5';\nself.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));\nself.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));\nself.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname!=='/es'||u.search!=='?offline=1'||e.request.mode!=='navigate')return;e.respondWith((async()=>{try{return await fetch(e.request)}catch{const r=await caches.match(u.href,{cacheName:CACHE});return r||new Response('No se ha preparado el juego sin conexión.',{status:503})}})())});";
