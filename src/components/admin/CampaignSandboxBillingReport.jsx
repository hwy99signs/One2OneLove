import {useEffect,useState} from 'react';
const metrics=[['activeMemberships','Active memberships'],['pendingMemberships','Pending memberships'],['suspendedMemberships','Suspended memberships'],['canceledMemberships','Canceled memberships'],['riskHolds','Risk holds'],['invoicePaidEvents','Applied invoice-paid events'],['invoiceFailedEvents','Recorded invoice-failure events'],['refundEvents','Recorded refund events'],['disputeEvents','Recorded dispute events'],['fraudWarningEvents','Recorded fraud warnings'],['heldEvents','Held events'],['ignoredEvents','Ignored events'],['recordedEvents','All recorded events']];
const liveMetrics=[['cancelAtPeriodEnd','Cancelling at period end'],['webhookFailureCount','Unresolved recorded webhook failures']];
const amounts=[['paidCents','Collected invoice payments'],['refundCents','Refunded amount'],['disputeCents','Disputed amount']];
const currency=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
export default function CampaignSandboxBillingReport({attempt}){
 const production=typeof window!=='undefined'&&window.location.origin==='https://one2onelove.com';
 const [state,setState]=useState({status:'loading',data:null});
 useEffect(()=>{const controller=new AbortController();setState({status:'loading',data:null});(async()=>{try{
 const response=await fetch('/api/admin/bonus-campaign/billing-report',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
 if(!response.ok)throw Error('Unavailable');
 const body=await response.json(),d=body.billingReport;
 if(body.ok!==true||d?.environment!==(production?'production':'sandbox')||d.excludedFromLive!==!production||d.currency!=='USD'||d.monthlyPriceCents!==599||metrics.some(([k])=>!Number.isSafeInteger(d[k])||d[k]<0)||!Number.isSafeInteger(d.estimatedMrrCents)||d.estimatedMrrCents<0||(production?d.estimatedMrrCents>599*d.activeMemberships||d.webhookFailureTrackingAvailable!==true||[...liveMetrics,...amounts].some(([k])=>!Number.isSafeInteger(d[k])||d[k]<0):d.estimatedMrrCents!==599*d.activeMemberships||d.webhookFailureTrackingAvailable!==false||d.webhookFailureCount!==null))throw Error('Invalid report');
 if(!controller.signal.aborted)setState({status:'ready',data:d});
 }catch{if(!controller.signal.aborted)setState({status:'unavailable',data:null})}})();return()=>controller.abort();},[attempt,production]);
 const d=state.data;
 return <section aria-labelledby="sandbox-report-heading" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
 <p className="text-sm font-bold text-amber-800">{production?'PRODUCTION · LIVE CAMPAIGN LEDGER':'SANDBOX ONLY · EXCLUDED FROM LIVE FINANCIAL TOTALS'}</p>
 <h3 id="sandbox-report-heading" className="mt-1 text-xl font-bold text-slate-900">Premier billing report</h3>
 {state.status!=='ready'&&<p role="status" className="mt-3 rounded-xl bg-amber-50 p-3">{state.status==='loading'?'Checking protected billing report…':'Secure billing report unavailable. No financial figures have been loaded.'}</p>}
 <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
 <div className="rounded-lg border p-3"><p className="text-sm">{production?'Estimated renewing MRR':'Estimated sandbox monthly recurring revenue'}</p><p className="text-xl font-bold">{d?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(d.estimatedMrrCents/100):'—'}</p></div>
 {(production?[...metrics,...liveMetrics]:metrics).map(([key,label])=><div key={key} className="rounded-lg border p-3"><p className="text-sm">{label}</p><p className="text-xl font-bold">{d?d[key]:'—'}</p></div>)}
 {production?amounts.map(([key,label])=><div key={key} className="rounded-lg border p-3"><p className="text-sm">{label}</p><p className="text-xl font-bold">{d?currency(d[key]):'—'}</p></div>):<div className="rounded-lg border p-3"><p className="text-sm">Webhook delivery failures</p><p className="font-semibold">Not tracked yet</p></div>}
 </div>
 <p className="mt-3 text-sm text-slate-600">{production?'Amounts use reconciled provider events; MRR excludes subscriptions scheduled to cancel. Webhook failures count recorded unresolved errors, not network failures that never reached the Worker.':'Event counts are not unique payments or refund amounts. Estimated MRR uses eligible sandbox memberships at $5.99 per month; it is not collected revenue. Failed delivery tracking requires additional integration.'}</p>
 </section>;
}
