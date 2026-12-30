import React,{useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
const PREVIEW='https://prelaunch-o2ol-unified-20261030-one2onelove-launch.hwy99signs.workers.dev';
const ROOT='/api/bonus-campaign/auth';
const COPY={
 en:{in:'Sign In',up:'Sign Up',out:'Sign Out',continue:'Continue with EVG ONE LOGIN',signup:'Create your EVG account, verify your email, then return to One2OneLove to sign in.',signin:'Use your existing verified EVG account to sign in securely.',unavailable:'Sign-in isn’t available right now. Please reload the page or try again in a few minutes.',failed:'Sign-out failed. Please try again.',connected:'You are signed in.'},
 es:{in:'Iniciar sesión',up:'Registrarse',out:'Cerrar sesión',continue:'Continuar con EVG ONE LOGIN',signup:'Crea tu cuenta EVG, verifica tu correo y vuelve a One2OneLove para iniciar sesión.',signin:'Usa tu cuenta EVG verificada para iniciar sesión de forma segura.',unavailable:'El inicio de sesión no está disponible en este momento. Recarga la página o inténtalo de nuevo en unos minutos.',failed:'No se pudo cerrar la sesión. Inténtalo de nuevo.',connected:'Has iniciado sesión.'},
 fr:{in:'Se connecter',up:"S’inscrire",out:'Se déconnecter',continue:'Continuer avec EVG ONE LOGIN',signup:"Créez votre compte EVG, vérifiez votre e-mail, puis revenez sur One2OneLove pour vous connecter.",signin:'Connectez-vous avec votre compte EVG vérifié.',unavailable:'La connexion n’est pas disponible pour le moment. Rechargez la page ou réessayez dans quelques minutes.',failed:'Échec de la déconnexion. Réessayez.',connected:'Vous êtes connecté.'},
 it:{in:'Accedi',up:'Iscriviti',out:'Esci',continue:'Continua con EVG ONE LOGIN',signup:'Crea il tuo account EVG, verifica la tua e-mail e torna su One2OneLove per accedere.',signin:'Accedi in sicurezza con il tuo account EVG verificato.',unavailable:'L’accesso non è disponibile al momento. Ricarica la pagina o riprova tra qualche minuto.',failed:'Disconnessione non riuscita. Riprova.',connected:'Hai effettuato l’accesso.'},
 de:{in:'Anmelden',up:'Registrieren',out:'Abmelden',continue:'Mit EVG ONE LOGIN fortfahren',signup:'Erstelle dein EVG-Konto, bestätige deine E-Mail-Adresse und melde dich anschließend bei One2OneLove an.',signin:'Melde dich sicher mit deinem verifizierten EVG-Konto an.',unavailable:'Die Anmeldung ist derzeit nicht verfügbar. Bitte lade die Seite neu oder versuche es in ein paar Minuten erneut.',failed:'Abmeldung fehlgeschlagen. Bitte erneut versuchen.',connected:'Du bist angemeldet.'}
};
const PRODUCTION='https://one2onelove.com';
export const isCampaignAccountPreview=()=>typeof window!=='undefined'&&[PREVIEW,PRODUCTION].includes(window.location.origin);
const productionAccount=()=>typeof window!=='undefined'&&window.location.origin===PRODUCTION;
// The header used to render its guest state (Sign In / Sign Up) from the very
// first paint, before the status check answered — a signed-in visitor saw
// "Sign In" for as long as that one fetch took, and forever if it failed
// once, with no retry (owner report, 2026-12-29; sampled live: guest state
// shown for ~4s, then Sign Out once the answer landed). Now the hook tracks
// whether an answer has actually arrived (`loaded`), remembers the last
// verified answer across in-app navigations, and retries a failed check
// before settling — so the header only ever shows a state it has verified.
let lastKnownStatus=null;
function useAccountStatus(){
 const location=useLocation(),[state,setState]=useState(()=>lastKnownStatus?{...lastKnownStatus,loaded:true}:{available:false,authenticated:false,loaded:false});
 useEffect(()=>{if(!isCampaignAccountPreview())return;const controller=new AbortController();
 const settle=s=>{if(controller.signal.aborted)return;lastKnownStatus={available:s.available,authenticated:s.authenticated};setState({...s,loaded:true});};
 const refresh=async(attempt=0)=>{try{const r=await fetch(ROOT+'/status',{credentials:'same-origin',cache:'no-store',signal:controller.signal});const d=await r.json();settle({available:r.ok&&d.ok===true&&d.available===true,authenticated:r.ok&&d.ok===true&&d.available===true&&d.authenticated===true});}catch{if(controller.signal.aborted)return;if(attempt<2)setTimeout(()=>{if(!controller.signal.aborted)refresh(attempt+1);},attempt===0?700:1600);else settle({available:false,authenticated:false});}};
 refresh();const onRefresh=()=>refresh();window.addEventListener('focus',onRefresh);window.addEventListener('pageshow',onRefresh);
 return()=>{controller.abort();window.removeEventListener('focus',onRefresh);window.removeEventListener('pageshow',onRefresh)};},[location.pathname,location.search]);
 return state;
}
export function CampaignAccountHeader({language='en'}){
 const t=COPY[language]||COPY.en,state=useAccountStatus(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 if(!isCampaignAccountPreview()||(productionAccount()&&(!state.loaded||!state.available)))return null;
 async function logout(){if(busy)return;setBusy(true);setFailed(false);try{const r=await fetch(ROOT+'/logout',{method:'POST',credentials:'same-origin',cache:'no-store'});if(!r.ok||(await r.json()).signedOut!==true)throw Error();window.location.replace('/Home');}catch{setFailed(true);setBusy(false);}}
 const style='rounded-lg border border-white/70 bg-[#102454] px-3 py-2 text-sm font-bold text-white hover:bg-[#203b75] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';
 // Owner directive (2026-12-29): the Sign In / Sign Up buttons live in the
 // header bar itself, where the Share This Page pill used to sit — no
 // separate strip under the header. `contents` lets the buttons join the
 // header row's flex layout directly.
 return <div data-campaign-account-header className="contents">
 {state.loaded?(state.authenticated?<button type="button" disabled={busy} onClick={logout} className={style}>{t.out}</button>:<><Link data-guest-allow to="/SignIn" className={style}>{t.in}</Link><Link data-guest-allow to="/SignUp" className={style}>{t.up}</Link></>):null}
 {failed&&<span role="alert" className="text-sm font-semibold text-white">{t.failed}</span>}
 </div>
}
export function CampaignAccountPage({language='en',signup=false}){
 const t=COPY[language]||COPY.en,state=useAccountStatus();
 // The card is wrapped in a plain div on purpose: site-width.css forces every
 // direct child of <main> to width:100%/max-width:100%, which stretched this
 // max-w-lg card to the full 1,400px page width on /SignIn and /SignUp.
 // Nested one level down, the card keeps its designed compact width.
 return <div><section className="mx-auto my-8 max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm"><h1 className="text-3xl font-bold">{signup?t.up:t.in}</h1><p className="mt-3 text-base">{state.authenticated?t.connected:signup?t.signup:t.signin}</p>
 {!state.authenticated&&(state.available?signup?<a href={productionAccount()?"https://evg-user-central-production.hwy99signs.workers.dev/signup":"https://evg-user-central-prelaunch.hwy99signs.workers.dev/signup"} className="mt-5 inline-block rounded-lg bg-[#102454] px-4 py-3 font-bold text-white">{t.up} · EVG ONE LOGIN</a>:<form method="post" action={ROOT+'/start'} className="mt-5"><button type="submit" className="rounded-lg bg-[#102454] px-4 py-3 font-bold text-white">{t.continue}</button></form>:<p role="status" className="mt-4 text-slate-700">{t.unavailable}</p>)}
 </section></div>
}
