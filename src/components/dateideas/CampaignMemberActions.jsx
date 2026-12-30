import {useEffect,useState} from 'react';
const labels={
 en:{signin:'Sign in with EVG ONE LOGIN',signout:'Sign out of this site',checkout:'Start Premier sandbox checkout',portal:'Manage sandbox subscription',check:'Check membership status',connected:'Secure sign-in verified.',unavailable:'Sandbox billing is not connected yet.',active:'Premier active — sandbox only.',pending:'Payment is awaiting verified confirmation.',inactive:'No active Premier sandbox entitlement.',failed:'The request could not be completed. Please try again.',testing:'Test environment — no live payments or live entitlements.',canceled:'Checkout canceled. No membership has been granted by this return.',returned:'Payment return received. Membership is confirmed only by the verified billing service.'},
 es:{signin:'Iniciar sesión con EVG ONE LOGIN',signout:'Cerrar sesión en este sitio',checkout:'Iniciar el pago de prueba de Premier',portal:'Gestionar la suscripción de prueba',check:'Comprobar el estado de la membresía',connected:'Inicio de sesión seguro verificado.',unavailable:'La facturación de prueba aún no está conectada.',active:'Premier activo — solo en pruebas.',pending:'El pago espera confirmación verificada.',inactive:'No hay una membresía Premier de prueba activa.',failed:'No se pudo completar la solicitud. Inténtalo de nuevo.',testing:'Entorno de pruebas — sin pagos ni derechos reales.',canceled:'Pago cancelado. Este retorno no ha otorgado ninguna membresía.',returned:'Se recibió el retorno del pago. Solo el servicio de facturación verificado confirma la membresía.'},
 fr:{signin:'Se connecter avec EVG ONE LOGIN',signout:'Se déconnecter de ce site',checkout:'Démarrer le paiement test Premier',portal:'Gérer l’abonnement test',check:'Vérifier le statut de l’abonnement',connected:'Connexion sécurisée vérifiée.',unavailable:'La facturation test n’est pas encore connectée.',active:'Premier actif — en test uniquement.',pending:'Le paiement attend une confirmation vérifiée.',inactive:'Aucun droit Premier test actif.',failed:'La demande n’a pas abouti. Réessayez.',testing:'Environnement de test — aucun paiement ni droit réel.',canceled:'Paiement annulé. Ce retour n’a accordé aucun abonnement.',returned:'Retour du paiement reçu. Seul le service de facturation vérifié confirme l’abonnement.'},
 it:{signin:'Accedi con EVG ONE LOGIN',signout:'Esci da questo sito',checkout:'Avvia il pagamento di prova Premier',portal:'Gestisci l’abbonamento di prova',check:'Verifica lo stato dell’abbonamento',connected:'Accesso sicuro verificato.',unavailable:'La fatturazione di prova non è ancora collegata.',active:'Premier attivo — solo in prova.',pending:'Il pagamento attende conferma verificata.',inactive:'Nessun diritto Premier di prova attivo.',failed:'Impossibile completare la richiesta. Riprova.',testing:'Ambiente di prova — nessun pagamento o diritto reale.',canceled:'Pagamento annullato. Questo ritorno non ha concesso alcun abbonamento.',returned:'Ricevuto il ritorno del pagamento. Solo il servizio di fatturazione verificato conferma l’abbonamento.'},
 de:{signin:'Mit EVG ONE LOGIN anmelden',signout:'Von dieser Website abmelden',checkout:'Premier-Testzahlung starten',portal:'Testabonnement verwalten',check:'Mitgliedschaftsstatus prüfen',connected:'Sichere Anmeldung bestätigt.',unavailable:'Testabrechnung noch nicht verbunden.',active:'Premier aktiv — nur Testmodus.',pending:'Die Zahlung wartet auf eine bestätigte Prüfung.',inactive:'Keine aktive Premier-Testberechtigung.',failed:'Die Anfrage konnte nicht abgeschlossen werden. Bitte erneut versuchen.',testing:'Testumgebung — keine echten Zahlungen oder Berechtigungen.',canceled:'Zahlung abgebrochen. Durch diese Rückkehr wurde keine Mitgliedschaft gewährt.',returned:'Zahlungsrückkehr empfangen. Nur der verifizierte Abrechnungsdienst bestätigt die Mitgliedschaft.'}
};
const enrollmentLabels={
 en:{join:'Join the free campaign',unlinked:'Join the campaign with your verified EVG email and explicit consent below.',joined:'Campaign membership verified.',unavailable:'Campaign enrollment is not connected yet.'},
 es:{join:'Unirme gratis a la campaña',unlinked:'Únete con tu correo EVG verificado y tu consentimiento explícito.',joined:'Membresía de la campaña verificada.',unavailable:'La inscripción en la campaña aún no está conectada.'},
 fr:{join:'Rejoindre gratuitement la campagne',unlinked:'Inscrivez-vous avec votre e-mail EVG vérifié et votre consentement explicite.',joined:'Adhésion à la campagne vérifiée.',unavailable:'L’inscription à la campagne n’est pas encore connectée.'},
 it:{join:'Unisciti gratuitamente alla campagna',unlinked:'Iscriviti con la tua e-mail EVG verificata e il tuo consenso esplicito.',joined:'Iscrizione alla campagna verificata.',unavailable:'L’iscrizione alla campagna non è ancora collegata.'},
 de:{join:'Kostenlos an der Kampagne teilnehmen',unlinked:'Tritt mit deiner verifizierten EVG-E-Mail und deiner ausdrücklichen Einwilligung bei.',joined:'Kampagnenmitgliedschaft bestätigt.',unavailable:'Die Kampagnenanmeldung ist noch nicht verbunden.'}
};
function memberState(d){return d?.ok===true&&typeof d.available==='boolean'&&Array.isArray(d.features)&&d.datingProfileActivation===false&&(d.available?['free','premier'].includes(d.plan):d.plan===null&&d.features.length===0)?d:null}
const ROOT='/api/bonus-campaign';
const statusCopy={
 en:{free:'Membership: Free',premier:'Membership: Premier (sandbox)',checking:'Checking membership status…',checked:'Membership status refreshed.',statusError:'Could not refresh the status. Please try again.',lastKnown:'Last verified status',checkoutUnavailable:'Checkout is temporarily unavailable. No new purchase was confirmed. Please check membership status.',checkoutFailed:'Checkout did not start. Please try again.',signIn:'Your session expired. Sign in again.',enroll:'Complete Free campaign enrollment before checkout.',existing:'A checkout or subscription is already recorded. Check membership status before trying again.',invalid:'The checkout request was invalid.',cancel:'Cancel Premier sandbox subscription',cancelConfirm:'Cancel this test subscription now? This will stop sandbox membership access once Stripe confirms it.',cancelPending:'Cancellation sent to Stripe. Check membership status to confirm.',canceledStatus:'Premier sandbox subscription canceled.'},
 es:{free:'Membresía: Gratis',premier:'Membresía: Premier (prueba)',checking:'Comprobando la membresía…',checked:'Estado de membresía actualizado.',statusError:'No se pudo actualizar el estado. Inténtalo de nuevo.',lastKnown:'Último estado verificado',checkoutUnavailable:'El pago no está disponible temporalmente. No se confirmó ninguna compra. Comprueba el estado.',checkoutFailed:'No se inició el pago. Inténtalo de nuevo.',signIn:'Tu sesión caducó. Inicia sesión de nuevo.',enroll:'Completa la inscripción gratuita antes del pago.',existing:'Ya existe un pago o una suscripción. Comprueba el estado.',invalid:'La solicitud de pago no es válida.',cancel:'Cancelar suscripción Premier de prueba',cancelConfirm:'¿Cancelar esta suscripción de prueba ahora?',cancelPending:'Cancelación enviada a Stripe. Comprueba el estado.',canceledStatus:'Suscripción Premier de prueba cancelada.'},
 fr:{free:'Abonnement : Gratuit',premier:'Abonnement : Premier (test)',checking:'Vérification de l’abonnement…',checked:'Statut de l’abonnement actualisé.',statusError:'Impossible d’actualiser le statut. Réessayez.',lastKnown:'Dernier statut vérifié',checkoutUnavailable:'Paiement temporairement indisponible. Aucun nouvel achat confirmé. Vérifiez le statut.',checkoutFailed:'Le paiement n’a pas démarré. Réessayez.',signIn:'Votre session a expiré. Reconnectez-vous.',enroll:'Terminez l’inscription gratuite avant le paiement.',existing:'Un paiement ou abonnement existe déjà. Vérifiez le statut.',invalid:'Demande de paiement invalide.',cancel:'Annuler l’abonnement Premier de test',cancelConfirm:'Annuler cet abonnement de test maintenant ?',cancelPending:'Annulation envoyée à Stripe. Vérifiez le statut.',canceledStatus:'Abonnement Premier de test annulé.'},
 it:{free:'Iscrizione: Gratuita',premier:'Iscrizione: Premier (prova)',checking:'Verifica dello stato…',checked:'Stato aggiornato.',statusError:'Impossibile aggiornare lo stato. Riprova.',lastKnown:'Ultimo stato verificato',checkoutUnavailable:'Pagamento temporaneamente non disponibile. Nessun nuovo acquisto confermato. Verifica lo stato.',checkoutFailed:'Pagamento non avviato. Riprova.',signIn:'Sessione scaduta. Accedi di nuovo.',enroll:'Completa l’iscrizione gratuita prima di pagare.',existing:'Esiste già un pagamento o abbonamento. Verifica lo stato.',invalid:'Richiesta di pagamento non valida.',cancel:'Annulla abbonamento Premier di prova',cancelConfirm:'Annullare ora questo abbonamento di prova?',cancelPending:'Annullamento inviato a Stripe. Verifica lo stato.',canceledStatus:'Abbonamento Premier di prova annullato.'},
 de:{free:'Mitgliedschaft: Kostenlos',premier:'Mitgliedschaft: Premier (Test)',checking:'Mitgliedschaft wird geprüft…',checked:'Mitgliedschaftsstatus aktualisiert.',statusError:'Status konnte nicht aktualisiert werden. Bitte erneut versuchen.',lastKnown:'Zuletzt bestätigter Status',checkoutUnavailable:'Zahlung vorübergehend nicht verfügbar. Kein neuer Kauf bestätigt. Status prüfen.',checkoutFailed:'Zahlung nicht gestartet. Bitte erneut versuchen.',signIn:'Sitzung abgelaufen. Erneut anmelden.',enroll:'Vor der Zahlung kostenlos registrieren.',existing:'Eine Zahlung oder ein Abonnement ist bereits vorhanden. Status prüfen.',invalid:'Ungültige Zahlungsanfrage.',cancel:'Premier-Testabonnement kündigen',cancelConfirm:'Dieses Testabonnement jetzt kündigen?',cancelPending:'Kündigung an Stripe gesendet. Status prüfen.',canceledStatus:'Premier-Testabonnement gekündigt.'}
};
const billingMessage=(copy,reason)=>({unavailable:copy.checkoutUnavailable,failed:copy.checkoutFailed,sign_in:copy.signIn,enroll:copy.enroll,existing:copy.existing,invalid_request:copy.invalid})[reason]||null;
const request=(path,options={})=>fetch(ROOT+path,{credentials:'same-origin',cache:'no-store',...options});
export function sandboxBillingState(d){
 return d?.ok===true&&d.mode==='sandbox'&&d.liveEntitlement===false&&typeof d.sandboxPremier==='boolean'&&['none','pending','active','suspended','canceled'].includes(d.state)&&(!d.sandboxPremier||d.state==='active')?d:null;
}
export function useCampaignMemberSession(enabled=true){
 const [session,setSession]=useState({available:false,authenticated:false}),[billing,setBilling]=useState(null),[member,setMember]=useState(null),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0),[checking,setChecking]=useState(true),[statusError,setStatusError]=useState(false),[cancelPending,setCancelPending]=useState(false);
 useEffect(()=>{
 if(!enabled)return;const controller=new AbortController();setChecking(true);setStatusError(false);
 (async()=>{try{
 const r=await request('/auth/status',{signal:controller.signal});
 if(!r.ok)throw Error();const sessionData=await r.json();
 if(sessionData.ok!==true||typeof sessionData.available!=='boolean'||typeof sessionData.authenticated!=='boolean'||sessionData.authenticated&&!sessionData.available)throw Error();
 if(controller.signal.aborted)return;setSession(sessionData);
 if(!sessionData.authenticated){setMember(null);setBilling(null);return}
 const [m,b]=await Promise.allSettled([
 request('/membership/status',{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();const data=memberState(await r.json());if(!data)throw Error();return data}),
 request('/billing/status',{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();const data=sandboxBillingState(await r.json());if(!data)throw Error();return data})
 ]);
 if(controller.signal.aborted)return;
 if(m.status==='fulfilled')setMember(m.value);
 if(b.status==='fulfilled'){setBilling(b.value);if(b.value.state==='canceled')setCancelPending(false)}
 // Free enrollment legitimately has no billing record until it is completed.
 setStatusError(m.status==='rejected'||(m.value?.available===true&&b.status==='rejected'));
 }catch{if(!controller.signal.aborted)setStatusError(true)}
 finally{if(!controller.signal.aborted)setChecking(false)}})();return()=>controller.abort()},[enabled,attempt]);
 async function act(action,payload){if(busy||!session.available||!session.authenticated)return;setBusy(true);setFailed(false);
 try{if(action==='logout'){const r=await request('/auth/logout',{method:'POST'});if(!r.ok||(await r.json()).signedOut!==true)throw Error();setSession({available:true,authenticated:false});setBilling(null);setMember(null);return}
 if(action==='enroll'){
 const r=await request('/membership/enroll',{method:'POST',...(payload?{headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{})});const d=r.ok?memberState(await r.json()):null;if(!d)throw Error();setMember(d);if(d.available)setAttempt(x=>x+1);return;
 }
 if(action==='cancel'){
 if(member?.available!==true||!billing||!['active','suspended'].includes(billing.state))throw Error();
 const r=await request('/billing/cancel',{method:'POST'}),d=await r.json();if(!r.ok||d.ok!==true||d.mode!=='sandbox'||d.liveEntitlement!==false||d.cancellationRequested!==true)throw Error();setCancelPending(true);setAttempt(x=>x+1);return;
 }
 if(member?.available!==true||!billing||!['checkout','portal'].includes(action)||action==='checkout'&&!['none','pending'].includes(billing.state)||action==='portal'&&['none','pending'].includes(billing.state))throw Error();
 const r=await request('/billing/'+action,{method:'POST'}),d=await r.json();if(!r.ok||d.ok!==true||d.mode!=='sandbox'||typeof d.url!=='string')throw Error();
 const u=new URL(d.url);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname!==(action==='checkout'?'checkout.stripe.com':'billing.stripe.com'))throw Error();window.location.assign(u.href)
 }catch{setFailed(true)}finally{setBusy(false)}}
 return {session,billing,member,busy,failed,checking,statusError,checked:attempt>0&&!checking&&!statusError,cancelPending,act,refresh:()=>{setFailed(false);setAttempt(x=>x+1)}};
}
const buttonClass='mt-4 w-full rounded-lg bg-[#102454] p-3 font-semibold text-white disabled:opacity-50';
const consentCopy={
en:{name:'First name',emailLanguage:'Weekly email language',consent:'I agree to receive the weekly 2027 challenge email. I can unsubscribe at any time. No campaign emails are sent in prelaunch.',intro:'Join with your verified EVG email.'},
es:{name:'Nombre',emailLanguage:'Idioma del correo semanal',consent:'Acepto recibir el correo semanal del reto 2027. Puedo cancelar la suscripción en cualquier momento. No se envían correos de campaña en las pruebas.',intro:'Únete con tu correo EVG verificado.'},
fr:{name:'Prénom',emailLanguage:'Langue de l’e-mail hebdomadaire',consent:'J’accepte de recevoir l’e-mail hebdomadaire du défi 2027. Je peux me désabonner à tout moment. Aucun e-mail de campagne n’est envoyé en préproduction.',intro:'Inscrivez-vous avec votre e-mail EVG vérifié.'},
it:{name:'Nome',emailLanguage:'Lingua dell’e-mail settimanale',consent:'Accetto di ricevere l’e-mail settimanale della sfida 2027. Posso annullare l’iscrizione in qualsiasi momento. Nessuna e-mail della campagna viene inviata in pre-lancio.',intro:'Iscriviti con la tua e-mail EVG verificata.'},
de:{name:'Vorname',emailLanguage:'Sprache der wöchentlichen E-Mail',consent:'Ich möchte die wöchentliche Challenge-E-Mail 2027 erhalten. Ich kann mich jederzeit abmelden. In der Testumgebung werden keine Kampagnen-E-Mails versendet.',intro:'Tritt mit deiner verifizierten EVG-E-Mail bei.'}
};
function SandboxEnrollmentForm({language,busy,act,label}){
 const t=consentCopy[language]||consentCopy.en,[name,setName]=useState(''),[emailLanguage,setEmailLanguage]=useState(language==='es'?'es':'en'),[consent,setConsent]=useState(false);
 return <form className="mt-4 space-y-3" onSubmit={e=>{e.preventDefault();if(!busy&&consent&&name.trim()&&name.trim().length<=80)act('enroll',{firstName:name.trim(),language:emailLanguage,consent:true,consentVersion:'2027-weekly-v1'})}}>
 <p className="text-sm text-slate-700">{t.intro}</p>
 <label className="block text-sm font-semibold">{t.name}<input required autoComplete="given-name" maxLength={80} value={name} onChange={e=>setName(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-400 p-2"/></label>
 <label className="block text-sm font-semibold">{t.emailLanguage}<select value={emailLanguage} onChange={e=>setEmailLanguage(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-400 p-2"><option value="en">English</option><option value="es">Español</option></select></label>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)} className="mt-1"/><span>{t.consent}</span></label>
 <button type="submit" disabled={busy||!consent||!name.trim()} className={buttonClass}>{label}</button></form>;
}
export function CampaignPlanAction({plan,sessionState,language,disabledLabel}){
 const c=labels[language]||labels.en,{session,billing,member,busy,checking,statusError,cancelPending,act}=sessionState,e=enrollmentLabels[language]||enrollmentLabels.en,t=statusCopy[language]||statusCopy.en;
 if(!session.available)return <button type="button" disabled className="mt-4 w-full rounded-lg bg-slate-200 p-3 font-semibold text-slate-700">{disabledLabel}</button>;
 if(!session.authenticated)return <form action={ROOT+'/auth/start'} method="post"><button type="submit" className={buttonClass}>{c.signin}</button></form>;
 if(plan==='Free'&&member?.available===false)return <SandboxEnrollmentForm language={language} busy={busy} act={act} label={e.join}/>;
 if(plan==='Free')return <button type="button" onClick={()=>act('logout')} disabled={busy} className={buttonClass}>{c.signout}</button>;
 if(member?.available!==true||!billing)return <button type="button" disabled className={buttonClass}>{checking?t.checking:c.unavailable}</button>;
 if(['none','pending'].includes(billing.state))return <form data-guest-allow method="post" action={ROOT+'/billing/checkout?navigate=1'}><button data-campaign-checkout type="submit" disabled={busy||checking||statusError} className={buttonClass}>{c.checkout}</button></form>;
 if(billing.state==='canceled')return <p className="mt-4 font-semibold text-slate-700">{t.canceledStatus}</p>;
 return <button data-guest-allow data-campaign-cancel type="button" disabled={busy||checking||statusError||cancelPending} onClick={()=>{if(window.confirm(t.cancelConfirm))act('cancel')}} className={buttonClass}>{cancelPending?t.cancelPending:t.cancel}</button>;
}
export function CampaignMemberStatus({sessionState,language,returnState}){
 const c=labels[language]||labels.en,{session,billing,member,busy,failed,checking,statusError,checked,cancelPending,refresh,act}=sessionState,e=enrollmentLabels[language]||enrollmentLabels.en,t=statusCopy[language]||statusCopy.en;
 const result=typeof window!=='undefined'?new URLSearchParams(window.location.search).get('billing_result'):null,notice=billingMessage(t,result);
 if(!session.available&&!returnState&&!notice&&!statusError)return null;
 return <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-slate-900 space-y-2">
 <p className="font-bold">{c.testing}</p>{notice&&<p role="alert" className="font-semibold text-red-800">{notice}</p>}{checking&&<p>{t.checking}</p>}{statusError&&<p role="alert">{t.statusError}{member?.available===true?' · '+t.lastKnown:''}</p>}{checked&&<p>{t.checked}</p>}{cancelPending&&<p>{t.cancelPending}</p>}
 {returnState==='sandbox-return'&&<p>{c.returned}</p>}{returnState==='sandbox-canceled'&&<p>{c.canceled}</p>}
 {session.authenticated&&<><p>{c.connected}</p><p>{member?.available===true?e.joined:member?.available===false?e.unlinked:e.unavailable}</p>{member?.available===true&&<p data-campaign-plan className="font-semibold">{member.plan==='premier'?t.premier:t.free}</p>}<p data-campaign-billing-state={billing?.state||'unknown'}>{!billing?(checking?t.checking:c.unavailable):billing.sandboxPremier?c.active:billing.state==='pending'?c.pending:billing.state==='canceled'?t.canceledStatus:c.inactive}</p><button data-guest-allow data-campaign-status type="button" onClick={refresh} disabled={busy||checking} className="rounded-lg border border-slate-500 px-3 py-2 font-medium">{c.check}</button>{member?.available===false&&<button type="button" onClick={()=>act('logout')} disabled={busy} className="ml-2 rounded-lg border border-slate-500 px-3 py-2 font-medium">{c.signout}</button>}</>}
 {failed&&<p className="font-semibold">{c.failed}</p>}
 </div>;
}
