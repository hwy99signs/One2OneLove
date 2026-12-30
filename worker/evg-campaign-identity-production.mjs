import {evgWorkerFetch} from './campaign-evg-production-transport.mjs';
// Isolated EVG ONE LOGIN campaign verifier. Central registry verification is required.
import {Client} from 'pg';
const ISSUER='https://ep-hidden-cake-bdxhkhkc.neonauth.c-8.us-east-2.aws.neon.tech/evg_user_central/auth';
const RESOURCE='https://one2onelove-campaign-auth-production.hwy99signs.workers.dev';
const CLIENT='fgPkWSadGyoJOzBDJFOrvBCHnkSFWTJL';
const AUDIENCE='one2onelove-campaign-production';
const HEADERS={'cache-control':'private, no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:HEADERS});
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const unb64=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))};
class IdentityRejection extends Error{constructor(code){super('Identity rejected');this.code=code}}
const reject=code=>{throw new IdentityRejection(code)};
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export function createCampaignIdentityHandler(fetcher=evgWorkerFetch,clock=()=>Math.floor(Date.now()/1000),makeClient=connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:5000})){
 async function verify(token,env){
  const parts=token.split('.');if(parts.length!==3)reject('token_format');
  const header=JSON.parse(dec.decode(unb64(parts[0])));if(header.alg!=='EdDSA'||typeof header.kid!=='string'||header.kid.length>255||header.crit!==undefined)reject('token_header');
  const r=await fetcher(ISSUER+'/.well-known/jwks.json',{redirect:'error',timeoutMs:8000});
  if(!r.ok)reject('jwks_http');
  const j=await r.json();const keys=Array.isArray(j.keys)?j.keys.filter(k=>k.kid===header.kid&&k.kty==='OKP'&&k.crv==='Ed25519'&&(!k.alg||k.alg==='EdDSA')&&(!k.use||k.use==='sig')):[];
  if(keys.length!==1)reject('signing_key');
  const key=await crypto.subtle.importKey('jwk',keys[0],{name:'Ed25519'},false,['verify']);
  if(!await crypto.subtle.verify({name:'Ed25519'},key,unb64(parts[2]),enc.encode(parts[0]+'.'+parts[1])))reject('signature');
  const c=JSON.parse(dec.decode(unb64(parts[1]))),now=clock();
  if(c.iss!==ISSUER)reject('issuer');if(!(Array.isArray(c.aud)?c.aud:[c.aud]).includes(RESOURCE))reject('audience');if(c.client_id!==CLIENT)reject('client');if(!uuid(c.sub))reject('subject');if(!Number.isSafeInteger(c.exp)||c.exp<=now||!Number.isSafeInteger(c.iat)||c.iat>now+60||(c.nbf!==undefined&&(!Number.isSafeInteger(c.nbf)||c.nbf>now)))reject('token_time');if(!String(c.scope||'').split(' ').includes('openid'))reject('scope');
  const u=await fetcher(ISSUER+'/oauth2/userinfo',{headers:{authorization:'Bearer '+token},redirect:'error',timeoutMs:8000});
  if(!u.ok)reject('userinfo_http');const user=await u.json();
  if(user.sub!==c.sub||user.email_verified!==true||typeof user.email!=='string'||user.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)||c.exp<=clock()||!env.CENTRAL_IDENTITY_DB?.connectionString)reject('userinfo_verified');
  const email=user.email.trim().toLowerCase();let db;
  try{
   db=makeClient(env.CENTRAL_IDENTITY_DB.connectionString);await db.connect();
   const r=await db.query('SELECT evg_user_id,membership_status,verified_email FROM evg_o2ol_rpc.sync_verified_identity($1::uuid,$2)',[c.sub,email]);
   const v=r.rows[0];if(r.rows.length!==1||v?.evg_user_id!==c.sub||!['pending','active'].includes(v.membership_status)||v.verified_email!==email||c.exp<=clock())reject('registry_result');
   return {active:true,issuer:ISSUER,audience:AUDIENCE,subject:c.sub,expiresAt:c.exp,verifiedEmail:email,centralMembershipState:v.membership_status};
  }finally{if(db)await db.end().catch(()=>{})}
 }
 return async(request,env)=>{
  const url=new URL(request.url);
  if(env.CAMPAIGN_ENV!=='production'||env.CAMPAIGN_PLATFORM!=='one2onelove'||env.CAMPAIGN_AUTH_ORIGIN!==RESOURCE)return reply({ok:false,error:'Not found'},404);
  // Only callers with a Cloudflare service binding can address the internal hostname.
  if(url.origin==='https://identity.internal'&&url.pathname==='/v1/member/session'){
   if(request.method!=='GET')return reply({ok:false,error:'Method not allowed'},405);
   if(env.CAMPAIGN_IDENTITY_ADAPTER_ENABLED!=='true'||!env.CENTRAL_IDENTITY_DB?.connectionString)return reply({ok:false,error:'Identity verification not activated'},503);
   const authorization=request.headers.get('authorization')||'';
   if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(authorization))return reply({ok:false,error:'Authentication required'},401);
   try{return reply(await verify(authorization.slice(7),env))}catch(e){const stage=e instanceof IdentityRejection?e.code:'identity_runtime';console.warn('O2OL_PRODUCTION_IDENTITY',stage);return new Response(JSON.stringify({ok:false,error:'Authentication required'}),{status:401,headers:{...HEADERS,'x-o2ol-identity-stage':stage}})}
  }
  if(url.origin!==RESOURCE)return reply({ok:false,error:'Not found'},404);
  if(request.method!=='GET')return reply({ok:false,error:'Method not allowed'},405);
  if(url.pathname==='/health')return reply({ok:true,platform:'one2onelove',environment:'production',oauth:'staged',loginEnabled:false,callbackEnabled:false,identityAdapterInstalled:true});
  if(url.pathname==='/evg-auth/start'||url.pathname==='/evg-auth/callback')return reply({ok:false,error:'Central sign-in is staged but not activated'},503);
  return reply({ok:false,error:'Not found'},404);
 };
}
export default {fetch:createCampaignIdentityHandler()};
