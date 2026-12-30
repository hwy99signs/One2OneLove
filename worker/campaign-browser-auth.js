import {evgWorkerFetch} from './campaign-evg-transport.mjs';
// Prelaunch-only browser login; central OAuth access token stays in a host-only HttpOnly cookie.
export const PREVIEW='https://prelaunch-o2ol-unified-20261030-one2onelove-launch.hwy99signs.workers.dev';
const ISSUER='https://ep-restless-surf-bdhuw1kw.neonauth.c-8.us-east-2.aws.neon.tech/evg_user_central/auth',RESOURCE='https://one2onelove-campaign-auth-prelaunch.hwy99signs.workers.dev',CLIENT='oaCeTHJeOIuDHESnCDblfLrccsiDOXPL',ROOT='/api/bonus-campaign/auth',CALLBACK=PREVIEW+ROOT+'/callback',HOME=PREVIEW+'/DateIdeas?section=membership';
const STATE='__Host-o2ol-evg-state',VERIFIER='__Host-o2ol-evg-verifier',SESSION='__Host-o2ol-campaign-session';
const H={'cache-control':'private, no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"};
const reply=(body,status=200,headers=H)=>new Response(JSON.stringify(body),{status,headers});
const b64=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const tokenPattern=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const readCookie=(req,name)=>{const values=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'=')).map(s=>s.slice(name.length+1));return values.length===1?values[0]:''};
const cookie=(name,value,age)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const clearFlow=h=>{h.append('set-cookie',cookie(STATE,'',0));h.append('set-cookie',cookie(VERIFIER,'',0))};
const isolated=env=>env.O2OL_DEPLOYMENT_ENV==='prelaunch'&&env.O2OL_PRELAUNCH_NO_OUTBOUND==='true';
const enabled=env=>isolated(env)&&env.BONUS_CAMPAIGN_AUTH_FLOW_ENABLED==='true'&&(env.BONUS_CAMPAIGN_IDENTITY_VERIFIED==='true'||env.BONUS_CAMPAIGN_AUTH_QA_ENABLED==='true')&&typeof env.BONUS_IDENTITY_SERVICE?.fetch==='function';
const redirect=(location,h=new Headers(H))=>{h.set('location',location);return new Response(null,{status:303,headers:h})};
const fail=(reason='callback_error')=>{const h=new Headers(H);clearFlow(h);console.warn('O2OL_F10_CALLBACK',reason);return redirect(HOME+'&evg=failed&evg_reason='+reason,h)};
export function campaignAuthorization(request,env){
 const explicit=request.headers.get('authorization')||'';
 if(explicit)return explicit;
 if(new URL(request.url).origin!==PREVIEW||!enabled(env))return '';
 const token=readCookie(request,SESSION);
 return token.length<=3000&&tokenPattern.test(token)?'Bearer '+token:'';
}
async function checkedIdentity(token,env,now){
 if(!token||token.length>3000||!tokenPattern.test(token))return null;
 const r=await env.BONUS_IDENTITY_SERVICE.fetch(new Request('https://identity.internal/v1/member/session',{headers:{authorization:'Bearer '+token}}));
 if(!r.ok)return null;const u=await r.json();
 if(u.active!==true||u.issuer!==ISSUER||u.audience!=='one2onelove-campaign-prelaunch'||typeof u.subject!=='string'||!u.subject.trim()||!Number.isSafeInteger(u.expiresAt)||u.expiresAt<=now)return null;
 return u;
}
export async function handleCampaignBrowserAuth(request,env,url=new URL(request.url),fetcher=evgWorkerFetch,clock=()=>Math.floor(Date.now()/1000)){
 if(!url.pathname.startsWith(ROOT+'/'))return null;
 const action=url.pathname.slice(ROOT.length),methods={'/status':'GET','/start':'POST','/callback':'GET','/logout':'POST'};
 if(!methods[action]||url.origin!==PREVIEW||!isolated(env))return reply({ok:false,error:'Not found'},404);
 if(request.method!==methods[action])return reply({ok:false,error:'Method not allowed'},405);
 if(request.method==='POST'&&request.headers.get('origin')!==PREVIEW)return reply({ok:false,error:'Invalid origin'},403);
 if(action==='/logout'){const h=new Headers(H);clearFlow(h);h.append('set-cookie',cookie(SESSION,'',0));return reply({ok:true,signedOut:true},200,h)}
 if(!enabled(env))return action==='/status'?reply({ok:true,available:false,authenticated:false}):reply({ok:false,error:'Central sign-in not activated'},503);
 if(action==='/status'){
  try{const user=await checkedIdentity(readCookie(request,SESSION),env,clock());return reply({ok:true,available:true,authenticated:!!user})}catch{return reply({ok:true,available:true,authenticated:false})}
 }
 if(action==='/start'){
  const state=random(),verifier=random(),challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  const p=new URLSearchParams({response_type:'code',client_id:CLIENT,redirect_uri:CALLBACK,resource:RESOURCE,scope:'openid email',state,code_challenge:challenge,code_challenge_method:'S256'});
  const h=new Headers(H);h.append('set-cookie',cookie(STATE,state,600));h.append('set-cookie',cookie(VERIFIER,verifier,600));return redirect(ISSUER+'/oauth2/authorize?'+p.toString(),h);
 }
 const state=readCookie(request,STATE),verifier=readCookie(request,VERIFIER),code=url.searchParams.get('code');
 if(!state||!verifier)return fail('missing_flow_cookie');
 if(!/^[A-Za-z0-9_-]{43}$/.test(state)||!/^[A-Za-z0-9_-]{43}$/.test(verifier)||url.searchParams.getAll('state').length!==1||url.searchParams.getAll('code').length!==1||url.searchParams.get('state')!==state||!code||code.length>2048||url.searchParams.has('error')||(url.searchParams.has('iss')&&url.searchParams.get('iss')!==ISSUER))return fail('invalid_callback');
 let stage='token_transport';
 try{
  const body=new URLSearchParams({grant_type:'authorization_code',client_id:CLIENT,code,code_verifier:verifier,redirect_uri:CALLBACK,resource:RESOURCE});
  const r=await fetcher(ISSUER+'/oauth2/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body,redirect:'error',timeoutMs:12000});
  if(!r.ok)return fail('token_http_'+r.status);stage='token_response';const j=await r.json(),token=j.access_token;
  if(typeof token!=='string'||!tokenPattern.test(token)||token.length>3000)return fail('token_format');
  stage='identity_service';
  const user=await checkedIdentity(token,env,clock());if(!user)return fail('identity_rejected');
  // The session cookie carries the EVG access token itself, so it must live
  // exactly as long as that token. A shorter cap (this was Math.min(900,…))
  // killed the cookie after 15 minutes while the token stayed valid for an
  // hour: the header flipped back to Sign In / Sign Up with no Sign Out
  // offered, even though the session was still good (owner report,
  // 2026-12-29; /status with the same token still answered authenticated).
  const ttl=user.expiresAt-clock();if(ttl<1)return fail('session_expired');
  const h=new Headers(H);clearFlow(h);h.append('set-cookie',cookie(SESSION,token,ttl));return redirect(HOME+'&evg=connected',h);
 }catch{return fail(stage+'_error')}
}
