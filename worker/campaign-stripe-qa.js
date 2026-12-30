import {workerFetch} from './campaign-worker-fetch.mjs';
// Owner-only QA, never a public purchase or membership fulfillment endpoint.
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
const root='/api/admin/bonus-campaign/stripe-sandbox';
const sessionId=/^cs_test_[A-Za-z0-9_]{10,255}$/;
const nonce=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ref=v=>typeof v==='string'&&v.trim()&&v.length<=255;
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const preview='https://prelaunch-o2ol-unified-20261030-one2onelove-launch.hwy99signs.workers.dev';
async function bodyOf(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw Error();
 const reader=request.body?.getReader();if(!reader)throw Error();
 const out=new Uint8Array(1024);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>out.length){await reader.cancel();throw Error();}out.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out.subarray(0,n)));if(!b||Array.isArray(b)||typeof b!=='object')throw Error();return b;
}
export async function handleCampaignStripeQa(request,env,url=new URL(request.url),fetcher=workerFetch){
 if(url.pathname!==root&&!url.pathname.startsWith(root+'/'))return null;
 const action=url.pathname.slice(root.length);
 const methods={'/status':'GET','/checkout':'POST','/verify':'POST'};
 if(!methods[action])return reply(404,{ok:false,error:'Not found'});
 if(request.method!==methods[action])return reply(405,{ok:false,error:'Method not allowed'});
 const key=env.STRIPE_CAMPAIGN_SANDBOX_SECRET_KEY||'',account=env.STRIPE_CAMPAIGN_SANDBOX_ACCOUNT_ID||'',price=env.STRIPE_CAMPAIGN_SANDBOX_PRICE_ID||'';
 if(url.origin!==preview||env.O2OL_DEPLOYMENT_ENV!=='prelaunch'||env.O2OL_PRELAUNCH_NO_OUTBOUND!=='true'||env.BONUS_CAMPAIGN_ADMIN_VERIFIED!=='true'||env.BONUS_CAMPAIGN_STRIPE_QA_ENABLED!=='true'||!env.EPSCIE_ADMIN_SERVICE||!env.EPSCIE_ADMIN_ISSUER||!env.CAMPAIGN_QA_AUDIT_SERVICE||!/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key)||!/^acct_[A-Za-z0-9]+$/.test(account)||!/^price_[A-Za-z0-9]+$/.test(price))return reply(503,{ok:false,error:'Owner-only sandbox QA not configured'});
 if(request.method==='POST'&&request.headers.get('origin')!==preview)return reply(403,{ok:false,error:'Invalid origin'});
 const assertion=request.headers.get('cf-access-jwt-assertion')||'';
 if(assertion.length>8192||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(assertion))return reply(401,{ok:false,error:'Owner authentication required'});
 let b={};
 if(request.method==='POST'){try{b=await bodyOf(request);if(action==='/checkout'&&(Object.keys(b).sort().join(',')!=='kind,nonce'||!['purchase','subscription'].includes(b.kind)||!nonce.test(b.nonce)))throw Error();if(action==='/verify'&&(Object.keys(b).join(',')!=='sessionId'||!sessionId.test(b.sessionId)))throw Error();}catch{return reply(400,{ok:false,error:'Invalid QA request'});}}
 const api=async(method,path,params,idempotency)=>{
  const h={authorization:'Bearer '+key,'Stripe-Version':'2026-12-16.endive'};let body;
  if(params){h['content-type']='application/x-www-form-urlencoded';body=new URLSearchParams(params);}
  if(idempotency)h['Idempotency-Key']=idempotency;
  const r=await fetcher('https://api.stripe.com/v1'+path,{method,headers:h,...(body?{body}:{}),redirect:'error',timeoutMs:20000});
  if(!r.ok)throw Error('Stripe request failed');return r.json();
 };
 let auditId,owner;
 try{
  const auth=await env.EPSCIE_ADMIN_SERVICE.fetch(new Request('https://epscie.internal/v1/internal/campaign-admin/session',{method:'POST',headers:{'content-type':'application/json','cf-access-jwt-assertion':assertion},body:JSON.stringify({audience:'one2onelove-campaign-prelaunch',scope:'campaign:stripe-qa'})}));
  if(!auth.ok)return reply(403,{ok:false,error:'Owner access denied'});
  const u=await auth.json(),now=Math.floor(Date.now()/1000);
  if(u.active!==true||u.issuer!==env.EPSCIE_ADMIN_ISSUER||u.audience!=='one2onelove-campaign-prelaunch'||u.role!=='owner'||!ref(u.subject)||!ref(u.deviceRef)||!ref(u.sessionRef)||u.deviceApproved!==true||u.mfaVerified!==true||!Number.isSafeInteger(u.expiresAt)||u.expiresAt<=now||!Number.isSafeInteger(u.stepUpAt)||u.stepUpAt>now||now-u.stepUpAt>300||!Array.isArray(u.scopes)||!u.scopes.includes('campaign:stripe-qa'))return reply(403,{ok:false,error:'Fresh owner authentication required'});
  owner=await digest(u.subject);
  auditId=crypto.randomUUID();
  const audit=await env.CAMPAIGN_QA_AUDIT_SERVICE.fetch(new Request('https://epscie.internal/v1/internal/campaign-qa/audit',{method:'POST',headers:{'content-type':'application/json','cf-access-jwt-assertion':assertion},body:JSON.stringify({auditId,actor:u.subject,deviceRef:u.deviceRef,sessionRef:u.sessionRef,action:'stripe_sandbox'+action,environment:'prelaunch'})}));
  if(!audit.ok)throw Error('Audit unavailable');
  const a=await audit.json();if(a.ok!==true||a.auditId!==auditId)throw Error('Audit unavailable');
  const acct=await api('GET','/account');if(acct.id!==account)throw Error('Wrong sandbox');
  const p=await api('GET','/prices/'+price);
  if(p.id!==price||p.livemode!==false||p.active!==true||p.unit_amount!==599||p.currency!=='usd'||p.type!=='recurring'||p.recurring?.interval!=='month'||p.recurring?.interval_count!==1||p.recurring?.usage_type!=='licensed')throw Error('Wrong sandbox price');
  if(action==='/status')return reply(200,{ok:true,mode:'sandbox',priceCents:599,checkoutEnabledForQa:true,entitlementActivation:false});
  if(action==='/checkout'){
   const sub=b.kind==='subscription',params={mode:sub?'subscription':'payment',success_url:preview+'/Admin?campaignQaSession={CHECKOUT_SESSION_ID}',cancel_url:preview+'/Admin?campaignQaCanceled=1','line_items[0][quantity]':'1','metadata[venture]':'o2ol','metadata[campaign]':'52-dates-2027','metadata[environment]':'sandbox','metadata[qa_owner]':owner,'metadata[qa_kind]':b.kind,'metadata[qa_nonce]':b.nonce,'integration_identifier':'o2ol-campaign-qa-'+crypto.randomUUID().replaceAll('-','').slice(0,8)};
   if(sub){params['line_items[0][price]']=price;params['subscription_data[metadata][venture]']='o2ol';params['subscription_data[metadata][campaign]']='52-dates-2027';params['subscription_data[metadata][environment]']='sandbox';}
   else{params['line_items[0][price_data][currency]']='usd';params['line_items[0][price_data][unit_amount]']='1000';params['line_items[0][price_data][product_data][name]']='One2OneLove QA only - sandbox purchase';}
   // Derive a stable integration label from the supplied random nonce for idempotent retry.
   params.integration_identifier='o2ol-campaign-qa-'+b.nonce.replaceAll('-','').slice(0,8);
   const s=await api('POST','/checkout/sessions',params,'o2ol-qa-'+owner.slice(0,24)+'-'+b.nonce);
   const location=new URL(s.url||'https://invalid.invalid');if(s.livemode!==false||!sessionId.test(s.id)||location.protocol!=='https:'||location.hostname!=='checkout.stripe.com'||s.mode!==params.mode)throw Error('Invalid checkout');
   return reply(201,{ok:true,sessionId:s.id,checkoutUrl:location.href,mode:'sandbox',entitlementActivation:false});
  }
  const s=await api('GET','/checkout/sessions/'+b.sessionId+'?expand%5B%5D=subscription.latest_invoice');
  if(s.livemode!==false||s.id!==b.sessionId||s.metadata?.venture!=='o2ol'||s.metadata?.campaign!=='52-dates-2027'||s.metadata?.environment!=='sandbox'||s.metadata?.qa_owner!==owner)return reply(404,{ok:false,error:'QA session not found'});
  const isSub=s.mode==='subscription',expected=isSub?599:1000;
  const sub=isSub?s.subscription:null,invoice=isSub?sub?.latest_invoice:null;
  const passed=s.status==='complete'&&s.payment_status==='paid'&&s.amount_total===expected&&s.currency==='usd'&&(!isSub||(sub?.livemode===false&&sub?.status==='active'&&invoice?.livemode===false&&invoice?.status==='paid'&&invoice?.amount_paid===599&&invoice?.currency==='usd'));
  return reply(200,{ok:true,passed,mode:'sandbox',kind:isSub?'subscription':'purchase',checkoutStatus:s.status,paymentStatus:s.payment_status,amountCents:s.amount_total,subscriptionStatus:isSub?sub?.status:null,invoiceStatus:isSub?invoice?.status:null,cleanupRequired:passed,entitlementActivation:false});
 }catch{return reply(503,{ok:false,error:'Sandbox QA unavailable; no entitlement activated'});}
}
