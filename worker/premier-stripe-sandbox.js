// Isolated Stripe sandbox adapter. Not routed or enabled by this module.
// The caller must authenticate EVG identity, resolve the member/customer mapping
// server-side, and durably reconcile entitlements before acknowledging a webhook.
const id=(v,p)=>typeof v==='string'&&new RegExp('^'+p+'_[A-Za-z0-9]+$').test(v);
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const fail=()=>{throw new Error('Sandbox billing unavailable');};
const events=new Set(['checkout.session.completed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed']);
const encoder=new TextEncoder();
function config(env){
 if(env.CAMPAIGN_ENV!=='prelaunch'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true'||env.CAMPAIGN_STRIPE_SANDBOX_ENABLED!=='true'||env.CAMPAIGN_IDENTITY_VERIFIED!=='true'||! /^(sk|rk)_test_[A-Za-z0-9]+$/.test(env.CAMPAIGN_STRIPE_TEST_KEY||'')||!id(env.CAMPAIGN_STRIPE_TEST_PRICE,'price'))fail();
 let origin;
 try{origin=new URL(env.CAMPAIGN_STRIPE_RETURN_ORIGIN);}catch{fail();}
 // Require a named preview Worker, not a public production/custom-domain URL.
 if(origin.protocol!=='https:'||origin.username||origin.password||origin.port||origin.pathname!=='/'||origin.search||origin.hash||!/^one2onelove-[a-z0-9-]*prelaunch\.[a-z0-9-]+\.workers\.dev$/.test(origin.hostname))fail();
 return {key:env.CAMPAIGN_STRIPE_TEST_KEY,price:env.CAMPAIGN_STRIPE_TEST_PRICE,origin:origin.origin};
}
export function createSandboxStripe(env,transport=fetch){
 const c=config(env);
 async function call(path,body,key){
  const headers={Authorization:'Bearer '+c.key};
  if(body)headers['Content-Type']='application/x-www-form-urlencoded';
  if(key)headers['Idempotency-Key']=key;
  const response=await transport('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers,body:body?new URLSearchParams(body).toString():undefined,redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)fail();
  const data=await response.json();
  // Checkout, price, customer, subscription and invoice objects include livemode.
  if(data.livemode!==false)fail();
  return data;
 }
 async function price(){
  const p=await call('prices/'+c.price);
  if(p.id!==c.price||p.active!==true||p.type!=='recurring'||p.currency!=='usd'||p.unit_amount!==599||p.recurring?.interval!=='month'||p.recurring?.interval_count!==1||p.recurring?.usage_type!=='licensed')fail();
 }
 return {
  async checkout({memberId,customerId,attemptId}){
   if(!uuid(memberId)||!id(customerId,'cus')||!uuid(attemptId))fail();
   await price();
   const customer=await call('customers/'+customerId);
   if(customer.id!==customerId||customer.deleted||customer.metadata?.venture!=='o2ol'||customer.metadata?.campaign!=='52-dates-2027'||customer.metadata?.member_id!==memberId)fail();
   const session=await call('checkout/sessions',{
    mode:'subscription',customer:customerId,client_reference_id:memberId,
    'line_items[0][price]':c.price,'line_items[0][quantity]':'1',
    'payment_method_types[0]':'card',
    'metadata[venture]':'o2ol','metadata[campaign]':'52-dates-2027','metadata[member_id]':memberId,
    'subscription_data[metadata][venture]':'o2ol','subscription_data[metadata][campaign]':'52-dates-2027','subscription_data[metadata][member_id]':memberId,
    success_url:c.origin+'/DateIdeas?billing=returned',cancel_url:c.origin+'/DateIdeas?billing=canceled'
   },'o2ol-premier-'+memberId+'-'+attemptId);
   if(!/^cs_test_[A-Za-z0-9]+$/.test(session.id||'')||session.customer!==customerId||session.mode!=='subscription')fail();
   let url;try{url=new URL(session.url);}catch{fail();}
   if(url.origin!=='https://checkout.stripe.com'||url.username||url.password)fail();
   return {sessionId:session.id,url:url.href};
  },
  async subscription({memberId,customerId,subscriptionId}){
   if(!uuid(memberId)||!id(customerId,'cus')||!id(subscriptionId,'sub'))fail();
   const s=await call('subscriptions/'+subscriptionId+'?expand%5B%5D=latest_invoice');
   if(s.id!==subscriptionId||s.customer!==customerId||s.metadata?.venture!=='o2ol'||s.metadata?.campaign!=='52-dates-2027'||s.metadata?.member_id!==memberId||s.items?.has_more!==false||s.items?.data?.length!==1||s.items.data[0].price?.id!==c.price||s.items.data[0].quantity!==1)fail();
   const invoice=s.latest_invoice;
   const periodEnd=s.items.data[0].current_period_end??s.current_period_end;
   // Deliberately conservative: no trial or unpaid grace period is inferred.
   const paid=s.status==='active'&&invoice?.livemode===false&&invoice?.customer===customerId&&invoice?.status==='paid'&&invoice?.currency==='usd'&&invoice?.amount_paid>=599&&Number.isSafeInteger(periodEnd)&&periodEnd>Math.floor(Date.now()/1000);
   return {subscriptionId,status:s.status,paid,periodEnd:Number.isSafeInteger(periodEnd)?periodEnd:null};
  }
 };
}
export async function verifySandboxWebhook(env,raw,signature,now=Math.floor(Date.now()/1000)){
 config(env);
 const secret=env.CAMPAIGN_STRIPE_TEST_WEBHOOK_SECRET;
 if(typeof secret!=='string'||!/^whsec_[A-Za-z0-9]+$/.test(secret)||typeof raw!=='string'||encoder.encode(raw).length>1048576||typeof signature!=='string'||signature.length>4096)fail();
 const parts=signature.split(',').map(p=>p.trim().split('='));
 const ts=parts.filter(([k])=>k==='t');const sigs=parts.filter(([k,v])=>k==='v1'&&/^[a-f0-9]{64}$/i.test(v||''));
 if(ts.length!==1||!/^\d+$/.test(ts[0][1]||'')||!sigs.length||Math.abs(now-Number(ts[0][1]))>300)fail();
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 let valid=false;
 for(const [,hex] of sigs){const bytes=Uint8Array.from(hex.match(/../g),h=>parseInt(h,16));if(await crypto.subtle.verify('HMAC',key,bytes,encoder.encode(ts[0][1]+'.'+raw)))valid=true;}
 if(!valid)fail();
 let event;try{event=JSON.parse(raw);}catch{fail();}
 if(event.livemode!==false||!id(event.id,'evt')||event.data?.object?.livemode!==false)fail();
 return {event,recognized:events.has(event.type)};
}
