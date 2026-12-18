import template from './dashboard-template.js';
import spanish from './locale-es.js';
const labels={...spanish,
preview:"Versión de prelanzamiento · Funciones en integración",
connectionPending:"Esta función se conectará al motor compartido antes del lanzamiento.",
selectMode:"Selecciona uno de los cuatro desafíos.",
guestRound:"Modo invitado: 10 acertijos, 60 segundos por acertijo.",
registerRequired:"El registro gratuito permite acceder a esta función.",
bankPending:"La partida en español estará disponible al conectar el banco de palabras validado.",
shareTitle:"¡Ponte a prueba con Alpha-Numberic!",
linkCopied:"Enlace copiado.",
benefit1:"Accede a todos los niveles de dificultad.",
benefit2:"Personaliza las partidas y guarda tu progreso.",
benefit3:"Participa en partidas multijugador y clasificaciones.",
rankPending:"Las clasificaciones en español se conectarán antes del lanzamiento.",
accountPending:"La cuenta compartida se conectará antes del lanzamiento. No introduzcas credenciales en esta vista.",
flightPending:"La modalidad sin conexión se conectará al motor compartido antes del lanzamiento."
};
const headers={"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-robots-tag":"noindex, nofollow","x-content-type-options":"nosniff","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
export default {async fetch(request){
const url=new URL(request.url);
if(!['GET','HEAD'].includes(request.method))return new Response("Método no permitido",{status:405});
if(url.pathname==="/health")return Response.json({status:"ok",stage:"prelaunch",build:"international-es-2",locale:"es",approvedArtwork:true,fullWidthTouchLayout:true,gameEngineConnected:false,adminConnected:false,wordBankConnected:false},{headers:{"cache-control":"no-store","x-robots-tag":"noindex"}});
if(/^\/(admin|en|api\/admin)(\/|$)/i.test(url.pathname)||url.searchParams.get("lang")==="en")return new Response("Acceso restringido",{status:403,headers:{"cache-control":"no-store","x-robots-tag":"noindex"}});
if(url.pathname!=="/"&&url.pathname!=="/es")return new Response("No encontrado",{status:404});
const mobileLayout = `
/* Preserve artwork proportions, remove the desktop width cap on touch screens. */
@media (max-width:600px), (hover:none) and (pointer:coarse), (any-pointer:coarse) and (max-width:1200px) {
  main { width:100%; max-width:none; margin:0; }
}
html { -webkit-text-size-adjust:100%; text-size-adjust:100%; }
main.touch-full-width { width:100%; max-width:none; margin:0; }
`;
const touchLayout = `<script>if(navigator.maxTouchPoints>0 && (innerWidth<=1200 || matchMedia('(pointer:coarse)').matches)){document.querySelector('main').classList.add('touch-full-width');}</script>`;
const page=template.replace("</style>",mobileLayout+"</style>").replace("</body>",touchLayout+"</body>").replace("__LOCALE_JSON__",JSON.stringify(labels).replace(/</g,"\\u003c"));
return new Response(request.method==="HEAD"?null:page,{headers});
}};
