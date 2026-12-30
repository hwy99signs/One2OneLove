// Proposed EVG ONE LOGIN service contract, not yet bound to a verified provider.
// This handler never trusts a client-supplied user ID, plan, or profile status.
import {Client} from 'pg';
import {connectionProof} from './campaign-connection-proof.js';
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const allowed=new Set(['couples_dates','solo_dates','basic_passport','dating_opt_in','basic_matching','basic_messaging','advanced_passport','amora_expanded','bianca_expanded','compatibility_insights','personalized_dates','advanced_journal','expanded_album','digital_yearbook','achievement_reports']);
export function createMemberHandler(makeClient=connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:5000})){
 return async (request,env)=>{
  const proof=await connectionProof(request,env,'member',makeClient);if(proof)return proof;
  const path=new URL(request.url).pathname,enroll=path==='/api/bonus-campaign/membership/enroll';
  if(path!=='/api/bonus-campaign/membership/status'&&!enroll)return reply({error:'Not found'},404);
  if(request.method!==(enroll?'POST':'GET'))return reply({error:'Method not allowed'},405);
  const qa=env.CAMPAIGN_SANDBOX_QA_ENABLED==='true'&&new URL(request.url).origin==='https://member.internal';
  if(enroll&&(request.headers.get('origin')!=='https://prelaunch-o2ol-unified-20261030-one2onelove-launch.hwy99signs.workers.dev'||(request.body!==null&&!qa)))return reply({error:'Invalid enrollment'},403);
  if(env.CAMPAIGN_ENV!=='prelaunch'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true'||(env.CAMPAIGN_IDENTITY_VERIFIED!=='true'&&!(env.CAMPAIGN_SANDBOX_QA_ENABLED==='true'&&new URL(request.url).origin==='https://member.internal'))||!env.EVG_IDENTITY_SERVICE||!env.MEMBER_DB?.connectionString||!env.EVG_EXPECTED_ISSUER)return reply({error:'Member access not activated'},503);
  const authorization=request.headers.get('authorization')||'';
  if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(authorization))return reply({error:'Authentication required'},401);
  let db;
  try{
   const r=await env.EVG_IDENTITY_SERVICE.fetch(new Request('https://identity.internal/v1/member/session',{method:'GET',headers:{authorization}}));
   if(r.status===401||r.status===403)return reply({error:'Authentication required'},401);
   if(!r.ok)throw Error('Identity unavailable');
   const u=await r.json();
   if(u.active!==true||u.issuer!==env.EVG_EXPECTED_ISSUER||u.audience!=='one2onelove-campaign-prelaunch'||typeof u.subject!=='string'||u.subject.length>255||!u.subject.trim()||!Number.isSafeInteger(u.expiresAt)||u.expiresAt<=Math.floor(Date.now()/1000))return reply({error:'Authentication required'},401);
   db=makeClient(env.MEMBER_DB.connectionString);await db.connect();
   if(enroll&&(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(u.subject)||!['pending','active'].includes(u.centralMembershipState)||typeof u.verifiedEmail!=='string'||u.verifiedEmail.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.verifiedEmail)))return reply({error:'Verified central membership required'},403);
   let consent=null;
   if(enroll&&request.body!==null){
    if(!qa||request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Invalid enrollment consent'},400);
    const reader=request.body.getReader(),chunks=[];let length=0;try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>2048){await reader.cancel();return reply({error:'Invalid enrollment consent'},400)}chunks.push(value)}}finally{reader.releaseLock()}
    const bytes=new Uint8Array(length);let off=0;for(const chunk of chunks){bytes.set(chunk,off);off+=chunk.length}
    try{consent=JSON.parse(new TextDecoder().decode(bytes))}catch{return reply({error:'Invalid enrollment consent'},400)}
    if(!consent||typeof consent!=='object'||Object.keys(consent).sort().join(',')!=='consent,consentVersion,firstName,language'||consent.consent!==true||consent.consentVersion!=='2027-weekly-v1'||!['en','es'].includes(consent.language)||typeof consent.firstName!=='string'||!consent.firstName.trim()||consent.firstName.trim().length>80)return reply({error:'Invalid enrollment consent'},400);
   }
   const result=consent?await db.query('SELECT public.bonus_campaign_sandbox_enroll_with_consent($1::uuid,$2,$3,$4,$5) AS access',[u.subject,u.verifiedEmail,consent.firstName.trim(),consent.language,consent.consentVersion]):enroll?await db.query('SELECT public.bonus_campaign_sandbox_enroll($1::uuid,$2) AS access',[u.subject,u.verifiedEmail]):await db.query('SELECT public.bonus_campaign_member_access($1) AS access',[u.subject]);
   const access=result.rows[0]?.access;
   if(access?.available!==true)return reply({ok:true,available:false,plan:null,features:[],datingProfileActivation:false});
   if(!['free','premium'].includes(access.plan)||!Array.isArray(access.features)||access.features.some(f=>!allowed.has(f)))throw Error('Invalid access');
   return reply({ok:true,available:true,plan:access.plan==='premium'?'premier':'free',features:[...new Set(access.features)],datingProfileActivation:false});
  }catch{return reply({error:'Member access temporarily unavailable'},503);}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
export default {fetch:createMemberHandler()};
