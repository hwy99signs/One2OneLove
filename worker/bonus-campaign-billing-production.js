import {stripeWorkerFetch} from './campaign-stripe-transport.mjs';
import {Client} from 'pg';
const ROOT='/api/bonus-campaign/billing',BASE='https://one2onelove.com';
const hdr={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const res=(status,b)=>new Response(JSON.stringify(b),{status,headers:hdr});
const id=(v,p)=>typeof v==='string'&&new RegExp('^'+p+'[A-Za-z0-9_]+$').test(v);
const oid=(o)=>typeof o==='string'?o:o?.id;
const events=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed','charge.refunded','charge.dispute.created','radar.early_fraud_warning.created']);
const risks=new Set(['charge.refunded','charge.dispute.created','radar.early_fraud_warning.created']);
const enc=new TextEncoder();
async function bounded(r,max){const read=r.body?.getReader();if(!read)throw Error();let n=0;const b=new Uint8Array(max);try{while(true){const {done,value}=await read.read();if(done)break;if(n+value.length>max){await read.cancel();throw Error();}b.set(value,n);n+=value.length;}}finally{read.releaseLock();}return b.slice(0,n);}
export async function validStripeSignature(bytes,sig,secret,now=Math.floor(Date.now()/1000)){
 if(typeof sig!=='string'||sig.length>4096||!secret?.startsWith('whsec_'))return false;
 const fields=sig.split(',').map(x=>x.split('='));const ts=fields.filter(x=>x[0]==='t');if(ts.length!==1||!/^\d{1,12}$/.test(ts[0][1]))return false;
 const t=Number(ts[0][1]);if(Math.abs(now-t)>300)return false;
 const pre=enc.encode(String(t)+'.'),data=new Uint8Array(pre.length+bytes.length);data.set(pre);data.set(bytes,pre.length);
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 for(const [,hex] of fields.filter(x=>x[0]==='v1'))if(/^[0-9a-f]{64}$/.test(hex)&&await crypto.subtle.verify('HMAC',key,Uint8Array.from(hex.match(/../g),x=>parseInt(x,16)),data))return true;
 return false;
}
export function subscriptionState(sub,price,now=Math.floor(Date.now()/1000)){
 if(sub?.livemode!==true||!id(sub.id,'sub_')||!id(oid(sub.customer),'cus_')||sub.metadata?.campaign!=='52-dates-2027'||sub.metadata?.environment!=='live'||sub.metadata?.venture!=='o2ol')return null;
 const items=sub.items?.data;if(!Array.isArray(items)||items.length!==1||oid(items[0].price)!==price||items[0].quantity!==1)return null;
 const inv=sub.latest_invoice,until=items[0].current_period_end??sub.current_period_end;
 const paid=inv?.livemode===true&&inv.status==='paid'&&inv.currency==='usd'&&inv.amount_paid===599&&oid(inv.customer)===oid(sub.customer)&&Number.isSafeInteger(until)&&until>now;
 return {livemode:true,customerId:oid(sub.customer),subscriptionId:sub.id,state:sub.status==='canceled'||sub.status==='incomplete_expired'?'canceled':sub.status==='active'&&paid?'active':'suspended',paidUntil:paid?until:null,cancelAtPeriodEnd:sub.cancel_at_period_end===true,periodEnd:Number.isSafeInteger(until)?until:null};
}
export function createBillingHandler(makeClient=s=>new Client({connectionString:s,connectionTimeoutMillis:5000,query_timeout:8000}),fetcher=stripeWorkerFetch){
 return async(request,env)=>{
  const u=new URL(request.url),a=u.pathname.slice(ROOT.length);if(!u.pathname.startsWith(ROOT+'/')||!['/status','/checkout','/portal','/cancel','/webhook'].includes(a))return res(404,{ok:false,error:'Not found'});
  if(request.method!==(a==='/status'?'GET':'POST'))return res(405,{ok:false,error:'Method not allowed'});
  const key=env.STRIPE_CAMPAIGN_LIVE_SECRET_KEY||'',account=env.STRIPE_CAMPAIGN_LIVE_ACCOUNT_ID||'',price=env.STRIPE_CAMPAIGN_LIVE_PRICE_ID||'';
  if(env.CAMPAIGN_ENV!=='production'||u.origin!=='https://billing.internal'||env.CAMPAIGN_BILLING_VERIFIED!=='true'||!env.BILLING_DB?.connectionString||!/^(sk|rk)_live_[A-Za-z0-9_]+$/.test(key)||account!=='acct_1U73u6CoKDheG1AS'||!id(price,'price_')||!env.STRIPE_CAMPAIGN_LIVE_WEBHOOK_SECRET?.startsWith('whsec_'))return res(503,{ok:false,error:'Campaign billing not connected'});
  if(a==='/checkout'&&(env.CAMPAIGN_PREMIER_OWNER_APPROVED!=='true'||env.CAMPAIGN_LIVE_PAYMENTS_ENABLED!=='true'))return res(503,{ok:false,error:'Live checkout not activated'});
  let stage='identity';
  const api=async(method,path,params,idem)=>{const headers={authorization:'Bearer '+key,'Stripe-Version':'2026-12-16.endive'};if(params)headers['content-type']='application/x-www-form-urlencoded';if(idem)headers['Idempotency-Key']=idem;const r=await fetcher('https://api.stripe.com/v1'+path,{method,headers,...(params?{body:new URLSearchParams(params)}:{}),redirect:'error',timeoutMs:15000});if(!r.ok){console.warn('O2OL_F11_PROVIDER',stage,r.status);throw Error('Stripe request failed')}return r.json();};
  let db,event;
  try{
   let subject;
   if(a==='/webhook'){
    const bytes=await bounded(request,262144);if(!await validStripeSignature(bytes,request.headers.get('stripe-signature'),env.STRIPE_CAMPAIGN_LIVE_WEBHOOK_SECRET))return res(400,{ok:false,error:'Invalid webhook signature'});
    event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(event.livemode!==true||!id(event.id,'evt_')||!Number.isSafeInteger(event.created)||(event.account&&event.account!==account))return res(400,{ok:false,error:'Invalid sandbox event'});
    if(!events.has(event.type))return res(200,{ok:true,ignored:true});
   }else{
    if(env.CAMPAIGN_IDENTITY_VERIFIED!=='true'||!env.EVG_IDENTITY_SERVICE||!env.EVG_EXPECTED_ISSUER)return res(503,{ok:false,error:'Identity not connected'});
    if(a!=='/status'&&request.headers.get('origin')!==BASE)return res(403,{ok:false,error:'Invalid origin'});
    const authorization=request.headers.get('authorization')||'';if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(authorization))return res(401,{ok:false,error:'Authentication required'});
    const auth=await env.EVG_IDENTITY_SERVICE.fetch(new Request('https://identity.internal/v1/member/session',{headers:{authorization}}));if(!auth.ok)return res(401,{ok:false,error:'Authentication required'});
    const x=await auth.json();if(x.active!==true||x.issuer!==env.EVG_EXPECTED_ISSUER||x.audience!=='one2onelove-campaign-production'||typeof x.subject!=='string'||!x.subject.trim()||x.subject.length>255||!Number.isSafeInteger(x.expiresAt)||x.expiresAt<=Math.floor(Date.now()/1000))return res(401,{ok:false,error:'Authentication required'});subject=x.subject;
   }
   stage='database_connect';db=makeClient(env.BILLING_DB.connectionString);await db.connect();
   const op=async(action,payload={})=>(await db.query('SELECT public.bonus_campaign_live_member($1,$2,$3::jsonb) AS result',[subject,action,JSON.stringify(payload)])).rows[0]?.result;
   // Status is the signed-webhook-backed membership ledger. A provider outage
   // must not erase a previously verified plan or disable a free member.
   if(a==='/status'){stage='status_ledger';const r=await op('status');if(!r)return res(403,{ok:false,error:'Verified campaign member required'});return res(200,{ok:true,mode:'live',state:r.state,livePremier:r.livePremier===true,paidUntil:r.paidUntil??null,cancelAtPeriodEnd:r.cancelAtPeriodEnd===true,cancellationPeriodEnd:r.cancellationPeriodEnd??null,liveEntitlement:r.livePremier===true});}
   stage='provider_account';const acct=await api('GET','/account');if(acct.id!==account)throw Error('Wrong account');
   stage='provider_price';const p=await api('GET','/prices/'+price);if(p.id!==price||p.livemode!==true||p.active!==true||p.currency!=='usd'||p.unit_amount!==599||p.recurring?.interval!=='month'||p.recurring?.interval_count!==1||p.recurring?.usage_type!=='licensed')throw Error('Wrong price');
   if(a==='/webhook'){
    const o=event.data?.object;if(!o||o.livemode!==true)return res(400,{ok:false,error:'Invalid event object'});
    let payload,subscription;
    if(risks.has(event.type)){
     const charge=event.type==='charge.refunded'?o:await api('GET','/charges/'+encodeURIComponent(oid(o.charge)||''));
     if(charge.livemode!==true||!id(oid(charge.customer),'cus_'))return res(200,{ok:true,ignored:true});
     payload={livemode:true,customerId:oid(charge.customer)};
     if(event.type==='charge.refunded'&&charge.currency==='usd'&&Number.isSafeInteger(charge.amount_refunded)&&charge.amount_refunded>=0)Object.assign(payload,{financialKind:'refund_total',financialObjectId:charge.id,financialAmountCents:charge.amount_refunded,financialCurrency:'usd'});
     if(event.type==='charge.dispute.created'&&o.currency==='usd'&&Number.isSafeInteger(o.amount)&&o.amount>=0)Object.assign(payload,{financialKind:'dispute',financialObjectId:o.id,financialAmountCents:o.amount,financialCurrency:'usd'});
    }else{
     let session=null;
     if(event.type.startsWith('checkout.session.')){
      if(!id(o.id,'cs_live_'))return res(400,{ok:false,error:'Invalid session'});
      session=await api('GET','/checkout/sessions/'+o.id);if(session.livemode!==true||session.mode!=='subscription'||session.metadata?.venture!=='o2ol'||session.metadata?.campaign!=='52-dates-2027'||session.metadata?.environment!=='live')return res(200,{ok:true,ignored:true});
      if(session.status!=='complete'||session.payment_status!=='paid')return res(200,{ok:true,pending:true});
      subscription=oid(session.subscription);
     }else if(event.type.startsWith('customer.subscription.'))subscription=o.id;
     else subscription=oid(o.parent?.subscription_details?.subscription)||oid(o.subscription);
     if(!id(subscription,'sub_'))return res(200,{ok:true,ignored:true});
     const sub=await api('GET','/subscriptions/'+subscription+'?expand%5B%5D=latest_invoice');
     payload=subscriptionState(sub,price);if(!payload)return res(200,{ok:true,ignored:true});
     if(event.type==='invoice.payment_failed'&&oid(sub.latest_invoice)===o.id)payload.state='suspended';
     const paidInvoice=event.type==='invoice.paid'?o:session?sub.latest_invoice:null;
     if(paidInvoice?.livemode===true&&paidInvoice.status==='paid'&&paidInvoice.currency==='usd'&&Number.isSafeInteger(paidInvoice.amount_paid)&&paidInvoice.amount_paid>=0&&oid(paidInvoice.customer)===payload.customerId)Object.assign(payload,{financialKind:'invoice_paid',financialObjectId:paidInvoice.id,financialAmountCents:paidInvoice.amount_paid,financialCurrency:'usd'});
     if(session){if(oid(session.customer)!==payload.customerId||oid(session.subscription)!==payload.subscriptionId)throw Error();payload.sessionId=session.id;}
    }
    const q=await db.query('SELECT public.bonus_campaign_live_apply_event($1,$2,$3,$4::jsonb) AS result',[event.id,event.type,event.created,JSON.stringify(payload)]);
    if(!q.rows[0]?.result)throw Error('Event rejected');
    if(q.rows[0].result.outcome==='unmapped'){await db.query('SELECT public.bonus_campaign_live_record_webhook_failure($1,$2)',[event.id,'mapping']);return res(503,{ok:false,error:'Event mapping pending'});}
    return res(200,{ok:true,outcome:q.rows[0].result.outcome});
   }
   if(a==='/cancel'){
    // Only the signed-in member's exact mapped sandbox subscription may be canceled.
    // No customer/subscription identifier is accepted from the browser.
    if(request.body!==null)return res(403,{ok:false,error:'Campaign cancellation not available'});
    stage='cancel_lookup';const r=await op('status');if(!r||!['active','suspended','canceled'].includes(r.state)||!id(r.subscriptionId,'sub_')||!id(r.customerId,'cus_'))return res(409,{ok:false,error:'No mapped sandbox subscription'});
    stage='cancel_verify';const current=await api('GET','/subscriptions/'+r.subscriptionId+'?expand%5B%5D=latest_invoice');const verified=subscriptionState(current,price);
    if(!verified||verified.subscriptionId!==r.subscriptionId||verified.customerId!==r.customerId)return res(403,{ok:false,error:'Subscription verification failed'});
    if(current.status==='canceled'||!['active','trialing','past_due','unpaid'].includes(current.status))return res(409,{ok:false,error:'No renewable sandbox subscription'});
    // Schedule at the paid period end. Never immediately delete the subscription.
    stage='cancel_provider';
    if(current.cancel_at_period_end!==true)await api('POST','/subscriptions/'+r.subscriptionId,{cancel_at_period_end:'true'},'o2ol-period-end-'+r.subscriptionId+'-'+verified.periodEnd);
    stage='cancel_readback';
    const scheduled=await api('GET','/subscriptions/'+r.subscriptionId+'?expand%5B%5D=latest_invoice');
    const confirmed=subscriptionState(scheduled,price);
    if(!confirmed||confirmed.subscriptionId!==r.subscriptionId||confirmed.customerId!==r.customerId||scheduled.cancel_at_period_end!==true||scheduled.status==='canceled'||!Number.isSafeInteger(confirmed.periodEnd)||confirmed.periodEnd<=Math.floor(Date.now()/1000))throw Error('Period end cancellation not verified');
    stage='cancel_record';const saved=await op('schedule_cancel',{subscriptionId:r.subscriptionId,customerId:r.customerId,cancelAtPeriodEnd:true,periodEnd:confirmed.periodEnd});
    if(saved?.cancelAtPeriodEnd!==true)throw Error('Cancellation ledger not confirmed');
    return res(200,{ok:true,mode:'live',cancellationRequested:true,cancelAtPeriodEnd:true,cancellationPeriodEnd:saved.cancellationPeriodEnd,paidUntil:saved.paidUntil??null,liveEntitlement:false});
   }
   if(a==='/portal'){
    const r=await op('status');if(!r||!id(r.customerId,'cus_'))return res(403,{ok:false,error:'No sandbox subscription'});
    const portal=await api('POST','/billing_portal/sessions',{customer:r.customerId,return_url:BASE+'/DateIdeas?section=membership'});const l=new URL(portal.url);if(l.protocol!=='https:'||l.hostname!=='billing.stripe.com')throw Error();return res(200,{ok:true,url:l.href,mode:'live'});
   }
   stage='checkout_reserve';let r=await op('reserve',{attemptId:crypto.randomUUID()});if(!r||r.state!=='pending'||!r.attemptId)return res(409,{ok:false,error:'Campaign subscription already exists or member unavailable'});
   stage='checkout_lookup';let session=r.sessionId?await api('GET','/checkout/sessions/'+r.sessionId):null;
   if(session&&session.livemode===true&&session.mode==='subscription'&&session.id===r.sessionId&&session.status==='expired'){
    // A new attempt is allowed only after Stripe confirms the exact mapped session expired.
    const retry=await op('retry_expired',{expiredSessionId:r.sessionId,attemptId:crypto.randomUUID()});
    if(!retry||retry.state!=='pending'||!retry.attemptId||retry.sessionId)return res(409,{ok:false,error:'Checkout reservation changed; refresh status'});
    r=retry;session=null;
   }
   if(session&&session.status==='complete')return res(409,{ok:false,error:'Payment confirmation pending; refresh status'});
   stage='checkout_create';const s=session||await api('POST','/checkout/sessions',{mode:'subscription','line_items[0][price]':price,'line_items[0][quantity]':'1',success_url:BASE+'/DateIdeas?premier=live-return',cancel_url:BASE+'/DateIdeas?premier=live-canceled','metadata[venture]':'o2ol','metadata[campaign]':'52-dates-2027','metadata[environment]':'live','subscription_data[metadata][venture]':'o2ol','subscription_data[metadata][campaign]':'52-dates-2027','subscription_data[metadata][environment]':'live',client_reference_id:'o2ol-premier-live-'+r.attemptId.replaceAll('-','')},'o2ol-premier-'+r.attemptId);
   if(s.livemode!==true||s.mode!=='subscription'||s.status!=='open'||!id(s.id,'cs_live_'))throw Error('Invalid session');
   const location=new URL(s.url);if(location.protocol!=='https:'||location.hostname!=='checkout.stripe.com')throw Error();
   stage='checkout_attach';if(!await op('attach',{attemptId:r.attemptId,sessionId:s.id}))throw Error('Mapping failed');
   return res(201,{ok:true,url:location.href,mode:'live',liveEntitlement:false});
  }catch{console.warn('O2OL_PRODUCTION_BILLING',stage);if(a==='/webhook'&&db&&event?.livemode===true&&id(event.id,'evt_'))await db.query('SELECT public.bonus_campaign_live_record_webhook_failure($1,$2)',[event.id,stage==='provider_account'?'account':stage==='provider_price'?'price':'ledger']).catch(()=>{});return res(503,{ok:false,error:'Campaign billing temporarily unavailable'});}finally{if(db)await db.end().catch(()=>{});}
 };
}
export default {fetch:createBillingHandler()};
