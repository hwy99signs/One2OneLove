import {handleCampaignBrowserAuth,campaignAuthorization} from './campaign-browser-auth-production.js';
// Prelaunch campaign gateway. No route trusts client identity or opens a production path.
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(status,error)=>new Response(JSON.stringify({ok:false,error}),{status,headers});
const routes=new Map([
 ['/api/bonus-campaign/membership/status',['GET','BONUS_CAMPAIGN_IDENTITY_VERIFIED','BONUS_MEMBER_SERVICE','member.internal','bearer']],
 ['/api/bonus-campaign/membership/enroll',['POST','BONUS_CAMPAIGN_IDENTITY_VERIFIED','BONUS_MEMBER_SERVICE','member.internal','member-empty']],
 ['/api/bonus-campaign/passport',['GET','BONUS_CAMPAIGN_PASSPORT_VERIFIED','BONUS_PASSPORT_SERVICE','passport.internal','bearer']],
 ['/api/bonus-campaign/solo/passport',['GET','BONUS_CAMPAIGN_PASSPORT_VERIFIED','BONUS_PASSPORT_SERVICE','passport.internal','bearer']],
 ['/api/bonus-campaign/experiences',['POST','BONUS_CAMPAIGN_PASSPORT_VERIFIED','BONUS_PASSPORT_SERVICE','passport.internal','member-body']],
 ['/api/bonus-campaign/solo/experiences',['POST','BONUS_CAMPAIGN_PASSPORT_VERIFIED','BONUS_PASSPORT_SERVICE','passport.internal','member-body']],
 ['/api/admin/bonus-campaign/schedule',['GET','BONUS_CAMPAIGN_ADMIN_VERIFIED','BONUS_ADMIN_SERVICE','admin.internal','assertion']],
 ['/api/admin/bonus-campaign/billing-report',['GET','BONUS_CAMPAIGN_ADMIN_VERIFIED','BONUS_ADMIN_SERVICE','admin.internal','assertion']],
 ['/api/admin/bonus-campaign/readiness',['GET','BONUS_CAMPAIGN_ADMIN_VERIFIED','BONUS_ADMIN_SERVICE','admin.internal','assertion']],
]);
const isolated=env=>env?.O2OL_DEPLOYMENT_ENV==='production'&&env.BONUS_CAMPAIGN_ENABLED==='true';
const PRODUCTION_ORIGIN='https://one2onelove.com';
const configured=(env,r,url)=>isolated(env)&&url?.origin===PRODUCTION_ORIGIN&&env[r[1]]==='true'&&typeof env[r[2]]?.fetch==='function';
async function boundedBody(request,max=4096){
 const reader=request.body?.getReader();if(!reader)throw Error('Missing body');
 const bytes=new Uint8Array(max);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>max){await reader.cancel();throw Error('Too large');}bytes.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 return bytes.subarray(0,n);
}
async function handlePrivateRoute(request,env,url){
 const m=url.pathname.match(/^\/api\/bonus-campaign\/(couples|solo)\/(journal|photos)(?:\/(week\/([1-9]|[1-4][0-9]|5[0-2])|([0-9a-f]{36})))?$/);
 if(!m)return null;
 const [,track,kind,suffix,week,id]=m,method=request.method;
 const photoRead=kind==='photos'&&id&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)&&method==='GET';
 const upload=kind==='photos'&&week&&method==='POST';
 const journal=kind==='journal'&&!suffix&&['GET','POST'].includes(method);
 const photoList=kind==='photos'&&!suffix&&method==='GET';
 if(!photoRead&&!upload&&!journal&&!photoList)return reply(405,'Method not allowed');
 if(url.origin!==PRODUCTION_ORIGIN||!isolated(env)||env.BONUS_CAMPAIGN_IDENTITY_VERIFIED!=='true'||env.BONUS_CAMPAIGN_PRIVATE_VERIFIED!=='true'||typeof env.BONUS_PRIVATE_SERVICE?.fetch!=='function')return reply(503,'Private memories not activated');
 const a=campaignAuthorization(request,env);
 if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(a))return reply(401,'Authentication required');
 if(method==='POST'&&request.headers.get('origin')!==url.origin)return reply(403,'Invalid origin');
 const forwarded=new Headers({authorization:a});let body;
 const photoTypes=new Set(['image/jpeg','image/png','image/webp']);
 if(method==='POST'){
  const type=request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(upload?!photoTypes.has(type):type!=='application/json')return reply(400,'Invalid content type');
  try{body=await boundedBody(request,upload?10485760:65536);}catch{return reply(400,'Invalid request');}
  forwarded.set('content-type',type);
 }
 try{
  const res=await env.BONUS_PRIVATE_SERVICE.fetch(new Request('https://private.internal'+url.pathname,{method,headers:forwarded,...(body===undefined?{}:{body})}));
  const type=res.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(photoRead&&res.status===200&&photoTypes.has(type))return new Response(res.body,{status:200,headers:{...headers,'content-type':type,'content-disposition':'inline','content-security-policy':"default-src 'none'; sandbox"}});
  if(type!=='application/json')return reply(503,'Private service unavailable');
  return new Response(res.body,{status:res.status,headers});
 }catch{return reply(503,'Private service unavailable');}
}

async function handleBillingRoute(request,env,url){
 const root='/api/bonus-campaign/billing';if(url.pathname!==root&&!url.pathname.startsWith(root+'/'))return null;
 const action=url.pathname.slice(root.length),method=action==='/status'?'GET':'POST';
 const browserCheckout=action==='/checkout'&&url.searchParams.get('navigate')==='1',browserCancel=action==='/cancel'&&url.searchParams.get('navigate')==='1',browserAction=browserCheckout||browserCancel;
 const returnToMembership=reason=>new Response(null,{status:303,headers:{...headers,location:PRODUCTION_ORIGIN+'/DateIdeas?section=membership&billing_result='+reason}});
 const billingFailure=(status,error,reason)=>browserAction&&url.origin===PRODUCTION_ORIGIN?returnToMembership(browserCancel&&reason==='unavailable'?'cancel_unavailable':reason):reply(status,error);
 if(!['/status','/checkout','/portal','/cancel','/webhook'].includes(action))return reply(404,'Not found');
 if(request.method!==method)return reply(405,'Method not allowed');
 if(url.origin!=='https://one2onelove.com'||!isolated(env)||env.BONUS_CAMPAIGN_PREMIER_OWNER_APPROVED!=='true'||env.BONUS_CAMPAIGN_BILLING_VERIFIED!=='true'||typeof env.BONUS_BILLING_SERVICE?.fetch!=='function')return billingFailure(503,'Premier billing not connected','unavailable');
 const h=new Headers();let body;
 if(action==='/webhook'){
  const sig=request.headers.get('stripe-signature')||'';if(!sig||sig.length>4096)return reply(400,'Invalid webhook signature');
  try{body=await boundedBody(request,262144);}catch{return reply(400,'Invalid webhook body');}
  h.set('stripe-signature',sig);h.set('content-type','application/json');
 }else{
  if(action==='/checkout'&&env.BONUS_CAMPAIGN_LIVE_PAYMENTS_ENABLED!=='true')return billingFailure(503,'Live checkout not activated','unavailable');
  if(env.BONUS_CAMPAIGN_IDENTITY_VERIFIED!=='true')return billingFailure(503,'Identity not connected','unavailable');
  if(method==='POST'&&request.headers.get('origin')!==url.origin)return reply(403,'Invalid origin');
  const a=campaignAuthorization(request,env);if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(a))return billingFailure(401,'Authentication required','sign_in');
  h.set('authorization',a);if(method==='POST'){if(request.body!==null){if(!browserAction)return reply(400,'Unexpected request body');try{if((await boundedBody(request,1)).length!==0)return returnToMembership('invalid_request')}catch{return returnToMembership('invalid_request')}}h.set('origin',url.origin);}
 }
 try{const r=await env.BONUS_BILLING_SERVICE.fetch(new Request('https://billing.internal'+url.pathname,{method,headers:h,...(body===undefined?{}:{body})}));if(!r.headers.get('content-type')?.toLowerCase().includes('application/json'))return billingFailure(503,'Billing service unavailable','unavailable');
  if(browserCancel){const d=await r.json();if(!r.ok||d.ok!==true||d.mode!=='live'||d.liveEntitlement!==false||d.cancelAtPeriodEnd!==true||d.cancellationRequested!==true)return returnToMembership(r.status===401?'sign_in':r.status===409?'cancel_conflict':'cancel_unavailable');return returnToMembership('cancel_scheduled')}
  if(browserCheckout){const d=await r.json();if(!r.ok||d.ok!==true||d.mode!=='live'||d.liveEntitlement!==false||typeof d.url!=='string')return returnToMembership(r.status===401?'sign_in':r.status===403?'enroll':r.status===409?'existing':r.status===503?'unavailable':'failed');const destination=new URL(d.url);if(destination.protocol!=='https:'||destination.hostname!=='checkout.stripe.com'||destination.username||destination.password||destination.port)return returnToMembership('failed');return new Response(null,{status:303,headers:{...headers,location:destination.href}})}
  return new Response(r.body,{status:r.status,headers});}catch{return billingFailure(503,'Billing service unavailable','unavailable');}
}

export async function handleCampaignGateway(request,env,url=new URL(request.url)){
 if(url.origin!==PRODUCTION_ORIGIN)return null;
 const browserAuth=await handleCampaignBrowserAuth(request,env,url);
 if(browserAuth)return browserAuth;
 const billing=await handleBillingRoute(request,env,url);
 if(billing)return billing;
 const path=url.pathname;
 if(path!=='/api/bonus-campaign'&&!path.startsWith('/api/bonus-campaign/')&&path!=='/api/admin/bonus-campaign'&&!path.startsWith('/api/admin/bonus-campaign/'))return null;
 if(path==='/api/bonus-campaign/status'){
  if(request.method!=='GET')return reply(405,'Method not allowed');
  return new Response(JSON.stringify({ok:true,environment:isolated(env)?'production':'unavailable',testRegistrationConfigured:false,outbound:false}),{headers});
 }
 const privateResponse=await handlePrivateRoute(request,env,url);
 if(privateResponse)return privateResponse;
 const r=routes.get(path);
 if(!r)return reply(503,'Campaign feature not activated');
 if(request.method!==r[0])return reply(405,'Method not allowed');
 if(!configured(env,r,url))return reply(503,'Campaign service unavailable');
 if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return reply(403,'Invalid origin');
 const forwarded=new Headers();let body;
 if(r[4]==='body'){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(400,'JSON required');
  try{body=await boundedBody(request,path.endsWith('/subscribe')?4096:512);}catch{return reply(400,'Invalid request');}
  forwarded.set('content-type','application/json');
 }else if(r[4]==='bearer'||r[4]==='member-body'||r[4]==='member-empty'){
  const a=campaignAuthorization(request,env);
  if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(a))return reply(401,'Authentication required');
  forwarded.set('authorization',a);
  if(r[4]==='member-empty'){if(request.body!==null){if(!isolated(env)||url.origin!==PRODUCTION_ORIGIN||request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(400,'Unexpected request body');try{body=await boundedBody(request,2048)}catch{return reply(400,'Invalid enrollment consent')}forwarded.set('content-type','application/json')}forwarded.set('origin',url.origin);}
  if(r[4]==='member-body'){
   if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(400,'JSON required');
   try{body=await boundedBody(request,24576);}catch{return reply(400,'Invalid request');}
   forwarded.set('content-type','application/json');
  }
 }else{
  const a=request.headers.get('cf-access-jwt-assertion')||'';
  if(a.length>8192||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(a))return reply(401,'Administrator authentication required');
  forwarded.set('cf-access-jwt-assertion',a);
  if(request.method==='POST'){if(request.body!==null)return reply(400,'Unexpected body');forwarded.set('origin',url.origin);}
 }
 try{
  const response=await env[r[2]].fetch(new Request('https://'+r[3]+path,{method:r[0],headers:forwarded,...(body===undefined?{}:{body})}));
  if(!response.headers.get('content-type')?.toLowerCase().includes('application/json'))return reply(503,'Campaign service unavailable');
  return new Response(response.body,{status:response.status,headers});
 }catch{return reply(503,'Campaign service unavailable');}
}
