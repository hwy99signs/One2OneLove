// Prelaunch campaign gateway. No route trusts client identity or opens a production path.
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(status,error)=>new Response(JSON.stringify({ok:false,error}),{status,headers});
const routes=new Map([
 ['/api/bonus-campaign/subscribe',['POST','BONUS_CAMPAIGN_TEST_SIGNUP_ENABLED','BONUS_SIGNUP_SERVICE','signup.internal','body']],
 ['/api/bonus-campaign/confirm',['POST','BONUS_CAMPAIGN_TEST_ACTIONS_ENABLED','BONUS_ACTION_SERVICE','subscriber.internal','body']],
 ['/api/bonus-campaign/unsubscribe',['POST','BONUS_CAMPAIGN_TEST_ACTIONS_ENABLED','BONUS_ACTION_SERVICE','subscriber.internal','body']],
 ['/api/bonus-campaign/early-access',['POST','BONUS_CAMPAIGN_TEST_EARLY_ACCESS_ENABLED','BONUS_EARLY_SERVICE','early.internal','body']],
 ['/api/bonus-campaign/membership/status',['GET','BONUS_CAMPAIGN_IDENTITY_VERIFIED','BONUS_MEMBER_SERVICE','member.internal','bearer']],
 ['/api/bonus-campaign/passport',['GET','BONUS_CAMPAIGN_PASSPORT_VERIFIED','BONUS_PASSPORT_SERVICE','passport.internal','bearer']],
 ['/api/bonus-campaign/solo/passport',['GET','BONUS_CAMPAIGN_PASSPORT_VERIFIED','BONUS_PASSPORT_SERVICE','passport.internal','bearer']],
 ['/api/bonus-campaign/experiences',['POST','BONUS_CAMPAIGN_PASSPORT_VERIFIED','BONUS_PASSPORT_SERVICE','passport.internal','member-body']],
 ['/api/bonus-campaign/solo/experiences',['POST','BONUS_CAMPAIGN_PASSPORT_VERIFIED','BONUS_PASSPORT_SERVICE','passport.internal','member-body']],
 ['/api/admin/bonus-campaign/schedule',['GET','BONUS_CAMPAIGN_ADMIN_VERIFIED','BONUS_ADMIN_SERVICE','admin.internal','assertion']],
 ['/api/admin/bonus-campaign/readiness',['GET','BONUS_CAMPAIGN_ADMIN_VERIFIED','BONUS_ADMIN_SERVICE','admin.internal','assertion']],
 ['/api/admin/bonus-campaign/pause',['POST','BONUS_CAMPAIGN_ADMIN_VERIFIED','BONUS_ADMIN_SERVICE','admin.internal','assertion']]
]);
const isolated=env=>env?.O2OL_DEPLOYMENT_ENV==='prelaunch'&&env.O2OL_PRELAUNCH_NO_OUTBOUND==='true';
const configured=(env,r)=>isolated(env)&&env[r[1]]==='true'&&typeof env[r[2]]?.fetch==='function';
async function boundedBody(request,max=4096){
 const reader=request.body?.getReader();if(!reader)throw Error('Missing body');
 const bytes=new Uint8Array(max);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>max){await reader.cancel();throw Error('Too large');}bytes.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 return bytes.subarray(0,n);
}
export async function handleCampaignGateway(request,env,url=new URL(request.url)){
 const path=url.pathname;
 if(path!=='/api/bonus-campaign'&&!path.startsWith('/api/bonus-campaign/')&&path!=='/api/admin/bonus-campaign'&&!path.startsWith('/api/admin/bonus-campaign/'))return null;
 if(path==='/api/bonus-campaign/status'){
  if(request.method!=='GET')return reply(405,'Method not allowed');
  return new Response(JSON.stringify({ok:true,environment:isolated(env)?'prelaunch':'unavailable',testRegistrationConfigured:configured(env,routes.get('/api/bonus-campaign/subscribe')),outbound:false}),{headers});
 }
 const r=routes.get(path);
 if(!r)return reply(503,'Campaign feature not activated');
 if(request.method!==r[0])return reply(405,'Method not allowed');
 if(!configured(env,r))return reply(503,'Campaign service unavailable');
 if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return reply(403,'Invalid origin');
 const forwarded=new Headers();let body;
 if(r[4]==='body'){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(400,'JSON required');
  try{body=await boundedBody(request,path.endsWith('/subscribe')?4096:512);}catch{return reply(400,'Invalid request');}
  forwarded.set('content-type','application/json');
 }else if(r[4]==='bearer'||r[4]==='member-body'){
  const a=request.headers.get('authorization')||'';
  if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(a))return reply(401,'Authentication required');
  forwarded.set('authorization',a);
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
