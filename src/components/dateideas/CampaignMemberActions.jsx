import {useEffect,useState} from 'react';
const labels={
 en:{signin:'Sign in with EVG ONE LOGIN',signout:'Sign out of this site',checkout:'Start Premier sandbox checkout',portal:'Manage sandbox subscription',check:'Check membership status',connected:'Secure sign-in verified.',unavailable:'Sandbox billing is not connected yet.',active:'Premier active — sandbox only.',pending:'Payment is awaiting verified confirmation.',inactive:'No active Premier sandbox entitlement.',failed:'The request could not be completed. Please try again.',testing:'Test environment — no live payments or live entitlements.',canceled:'Checkout canceled. No membership has been granted by this return.',returned:'Payment return received. Membership is confirmed only by the verified billing service.'},
 es:{signin:'Iniciar sesión con EVG ONE LOGIN',signout:'Cerrar sesión en este sitio',checkout:'Iniciar el pago de prueba de Premier',portal:'Gestionar la suscripción de prueba',check:'Comprobar el estado de la membresía',connected:'Inicio de sesión seguro verificado.',unavailable:'La facturación de prueba aún no está conectada.',active:'Premier activo — solo en pruebas.',pending:'El pago espera confirmación verificada.',inactive:'No hay una membresía Premier de prueba activa.',failed:'No se pudo completar la solicitud. Inténtalo de nuevo.',testing:'Entorno de pruebas — sin pagos ni derechos reales.',canceled:'Pago cancelado. Este retorno no ha otorgado ninguna membresía.',returned:'Se recibió el retorno del pago. Solo el servicio de facturación verificado confirma la membresía.'},
 fr:{signin:'Se connecter avec EVG ONE LOGIN',signout:'Se déconnecter de ce site',checkout:'Démarrer le paiement test Premier',portal:'Gérer l’abonnement test',check:'Vérifier le statut de l’abonnement',connected:'Connexion sécurisée vérifiée.',unavailable:'La facturation test n’est pas encore connectée.',active:'Premier actif — en test uniquement.',pending:'Le paiement attend une confirmation vérifiée.',inactive:'Aucun droit Premier test actif.',failed:'La demande n’a pas abouti. Réessayez.',testing:'Environnement de test — aucun paiement ni droit réel.',canceled:'Paiement annulé. Ce retour n’a accordé aucun abonnement.',returned:'Retour du paiement reçu. Seul le service de facturation vérifié confirme l’abonnement.'},
 it:{signin:'Accedi con EVG ONE LOGIN',signout:'Esci da questo sito',checkout:'Avvia il pagamento di prova Premier',portal:'Gestisci l’abbonamento di prova',check:'Verifica lo stato dell’abbonamento',connected:'Accesso sicuro verificato.',unavailable:'La fatturazione di prova non è ancora collegata.',active:'Premier attivo — solo in prova.',pending:'Il pagamento attende conferma verificata.',inactive:'Nessun diritto Premier di prova attivo.',failed:'Impossibile completare la richiesta. Riprova.',testing:'Ambiente di prova — nessun pagamento o diritto reale.',canceled:'Pagamento annullato. Questo ritorno non ha concesso alcun abbonamento.',returned:'Ricevuto il ritorno del pagamento. Solo il servizio di fatturazione verificato conferma l’abbonamento.'},
 de:{signin:'Mit EVG ONE LOGIN anmelden',signout:'Von dieser Website abmelden',checkout:'Premier-Testzahlung starten',portal:'Testabonnement verwalten',check:'Mitgliedschaftsstatus prüfen',connected:'Sichere Anmeldung bestätigt.',unavailable:'Testabrechnung noch nicht verbunden.',active:'Premier aktiv — nur Testmodus.',pending:'Die Zahlung wartet auf eine bestätigte Prüfung.',inactive:'Keine aktive Premier-Testberechtigung.',failed:'Die Anfrage konnte nicht abgeschlossen werden. Bitte erneut versuchen.',testing:'Testumgebung — keine echten Zahlungen oder Berechtigungen.',canceled:'Zahlung abgebrochen. Durch diese Rückkehr wurde keine Mitgliedschaft gewährt.',returned:'Zahlungsrückkehr empfangen. Nur der verifizierte Abrechnungsdienst bestätigt die Mitgliedschaft.'}
};
const ROOT='/api/bonus-campaign';
const request=(path,options={})=>fetch(ROOT+path,{credentials:'same-origin',cache:'no-store',...options});
export function sandboxBillingState(d){
 return d?.ok===true&&d.mode==='sandbox'&&d.liveEntitlement===false&&typeof d.sandboxPremier==='boolean'&&['none','pending','active','suspended','canceled'].includes(d.state)&&(!d.sandboxPremier||d.state==='active')?d:null;
}
export function useCampaignMemberSession(enabled=true){
 const [session,setSession]=useState({available:false,authenticated:false}),[billing,setBilling]=useState(null),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{if(!enabled)return;const controller=new AbortController();setBilling(null);setFailed(false);
 (async()=>{try{const r=await request('/auth/status',{signal:controller.signal});if(!r.ok)throw Error();const s=await r.json();if(s.ok!==true||typeof s.available!=='boolean'||typeof s.authenticated!=='boolean'||s.authenticated&&!s.available)throw Error();if(controller.signal.aborted)return;setSession(s);if(s.authenticated){const b=await request('/billing/status',{signal:controller.signal});const d=b.ok?sandboxBillingState(await b.json()):null;if(!controller.signal.aborted)setBilling(d)}}catch{if(!controller.signal.aborted){setSession({available:false,authenticated:false});setBilling(null)}}})();return()=>controller.abort()},[enabled,attempt]);
 async function act(action){if(busy||!session.available||!session.authenticated)return;setBusy(true);setFailed(false);
 try{if(action==='logout'){const r=await request('/auth/logout',{method:'POST'});if(!r.ok||(await r.json()).signedOut!==true)throw Error();setSession({available:true,authenticated:false});setBilling(null);return}
 if(!billing||!['checkout','portal'].includes(action)||action==='checkout'&&!['none','pending'].includes(billing.state)||action==='portal'&&['none','pending'].includes(billing.state))throw Error();
 const r=await request('/billing/'+action,{method:'POST'}),d=await r.json();if(!r.ok||d.ok!==true||d.mode!=='sandbox'||typeof d.url!=='string')throw Error();
 const u=new URL(d.url);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname!==(action==='checkout'?'checkout.stripe.com':'billing.stripe.com'))throw Error();window.location.assign(u.href)
 }catch{setFailed(true)}finally{setBusy(false)}}
 return {session,billing,busy,failed,act,refresh:()=>setAttempt(x=>x+1)};
}
const buttonClass='mt-4 w-full rounded-lg bg-[#102454] p-3 font-semibold text-white disabled:opacity-50';
export function CampaignPlanAction({plan,sessionState,language,disabledLabel}){
 const c=labels[language]||labels.en,{session,billing,busy,act}=sessionState;
 if(!session.available)return <button type="button" disabled className="mt-4 w-full rounded-lg bg-slate-200 p-3 font-semibold text-slate-700">{disabledLabel}</button>;
 if(!session.authenticated)return <form action={ROOT+'/auth/start'} method="post"><button type="submit" className={buttonClass}>{c.signin}</button></form>;
 if(plan==='Free')return <button type="button" onClick={()=>act('logout')} disabled={busy} className={buttonClass}>{c.signout}</button>;
 if(!billing)return <button type="button" disabled className={buttonClass}>{c.unavailable}</button>;
 const action=['none','pending'].includes(billing.state)?'checkout':'portal';
 return <button type="button" disabled={busy} onClick={()=>act(action)} className={buttonClass}>{action==='checkout'?c.checkout:c.portal}</button>;
}
export function CampaignMemberStatus({sessionState,language,returnState}){
 const c=labels[language]||labels.en,{session,billing,busy,failed,refresh}=sessionState;
 if(!session.available&&!returnState)return null;
 return <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-slate-900 space-y-2">
 <p className="font-bold">{c.testing}</p>
 {returnState==='sandbox-return'&&<p>{c.returned}</p>}{returnState==='sandbox-canceled'&&<p>{c.canceled}</p>}
 {session.authenticated&&<><p>{c.connected}</p><p>{!billing?c.unavailable:billing.sandboxPremier?c.active:billing.state==='pending'?c.pending:c.inactive}</p><button type="button" onClick={refresh} disabled={busy} className="rounded-lg border border-slate-500 px-3 py-2 font-medium">{c.check}</button></>}
 {failed&&<p className="font-semibold">{c.failed}</p>}
 </div>;
}
