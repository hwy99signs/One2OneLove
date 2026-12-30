import {Client} from 'pg';
import {connectionProof} from './campaign-connection-proof.js';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
const routes=new Map([['/api/bonus-campaign/passport',['couples','status','GET']],['/api/bonus-campaign/solo/passport',['solo','status','GET']],['/api/bonus-campaign/experiences',['couples','record','POST']],['/api/bonus-campaign/solo/experiences',['solo','record','POST']]]);
const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
async function readEntry(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw Error('Invalid content type');
 const reader=request.body?.getReader();if(!reader)throw Error('Missing body');const bytes=new Uint8Array(24576);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>bytes.length){await reader.cancel();throw Error('Too large');}bytes.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
 if(!b||Array.isArray(b)||Object.keys(b).sort().join(',')!=='experiencedOn,notes,week'||!Number.isInteger(b.week)||b.week<1||b.week>52||!dateOk(b.experiencedOn)||b.experiencedOn<'2027-01-04'||b.experiencedOn>'2028-01-02'||typeof b.notes!=='string'||!b.notes.trim()||b.notes.trim().length>4000)throw Error('Invalid entry');
 return [b.week,b.experiencedOn,b.notes.trim()];
}
export function createPassportHandler(makeClient=connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:5000})){
 return async(request,env)=>{
  const proof=await connectionProof(request,env,'passport',makeClient);if(proof)return proof;
  const route=routes.get(new URL(request.url).pathname);
  if(!route)return reply(404,{ok:false,error:'Not found'});
  if(request.method!==route[2])return reply(405,{ok:false,error:'Method not allowed'});
  if(env.CAMPAIGN_ENV!=='production'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true'||env.CAMPAIGN_IDENTITY_VERIFIED!=='true'||env.CAMPAIGN_PASSPORT_VERIFIED!=='true'||!env.EVG_IDENTITY_SERVICE||!env.EVG_EXPECTED_ISSUER||!env.PASSPORT_DB?.connectionString)return reply(503,{ok:false,error:'Passport not activated'});
  const authorization=request.headers.get('authorization')||'';
  if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(authorization))return reply(401,{ok:false,error:'Authentication required'});
  let args=[null,null,null],db;
  if(route[1]==='record'){try{args=await readEntry(request)}catch{return reply(400,{ok:false,error:'Invalid experience'});}}
  try{
   const auth=await env.EVG_IDENTITY_SERVICE.fetch(new Request('https://identity.internal/v1/member/session',{method:'GET',headers:{authorization}}));
   if([401,403].includes(auth.status))return reply(401,{ok:false,error:'Authentication required'});
   if(!auth.ok)throw Error('Identity unavailable');
   const u=await auth.json();
   if(u.active!==true||u.issuer!==env.EVG_EXPECTED_ISSUER||u.audience!=='one2onelove-campaign-production'||typeof u.subject!=='string'||!u.subject.trim()||u.subject.length>255||!Number.isSafeInteger(u.expiresAt)||u.expiresAt<=Math.floor(Date.now()/1000))return reply(401,{ok:false,error:'Authentication required'});
   db=makeClient(env.PASSPORT_DB.connectionString);await db.connect();
   const r=await db.query('SELECT public.bonus_campaign_live_passport_operation($1,$2,$3,$4::integer,$5::date,$6) AS result',[u.subject,route[0],route[1],...args]);
   const p=r.rows[0]?.result;if(!p)return reply(403,{ok:false,error:'Passport access or experience unavailable'});
   if(!Number.isInteger(p.completedWeeks)||p.completedWeeks<0||p.completedWeeks>52||!Array.isArray(p.entries)||p.entries.length!==p.completedWeeks||!Array.isArray(p.availableWeeks)||p.availableWeeks.length>52||new Set(p.entries.map(x=>x.week)).size!==p.entries.length||new Set(p.availableWeeks.map(x=>x.week)).size!==p.availableWeeks.length||p.entries.some(x=>!Number.isInteger(x.week)||x.week<1||x.week>52||!dateOk(x.experiencedOn)||typeof x.notes!=='string')||p.availableWeeks.some(x=>!Number.isInteger(x.week)||x.week<1||x.week>52||typeof x.title!=='string'||!x.title.trim()))throw Error('Invalid passport');
   return reply(200,{ok:true,completedWeeks:p.completedWeeks,entries:p.entries.map(({week,experiencedOn,notes})=>({week,experiencedOn,notes})),availableWeeks:p.availableWeeks.map(({week,title})=>({week,title}))});
  }catch{return reply(503,{ok:false,error:'Passport temporarily unavailable'});}finally{if(db)await db.end().catch(()=>{});}
 };
}
export default {fetch:createPassportHandler()};
