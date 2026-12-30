import { Client } from 'pg';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const blocked=()=>json({ok:false,error:'Registration unavailable'},503);
async function boundedJson(request){
 const reader=request.body?.getReader();if(!reader)throw Error('Missing body');
 const chunks=[];let length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>4096){await reader.cancel();throw Error('Too large');}chunks.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return JSON.parse(new TextDecoder().decode(bytes));
}
export function createSignupHandler(makeClient=(connectionString)=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:5000})){
 return async function fetch(request,env){
  if(new URL(request.url).pathname!=='/api/bonus-campaign/subscribe')return json({ok:false},404);
  if(request.method!=='POST')return json({ok:false},405);
  if(env.CAMPAIGN_ENV!=='prelaunch'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true'||env.CAMPAIGN_TEST_SIGNUP_ENABLED!=='true'||!env.SIGNUP_DB?.connectionString)return blocked();
  const allowed=new Set(String(env.CAMPAIGN_TEST_EMAIL_ALLOWLIST||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean));
  if(!allowed.size)return blocked();
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return json({ok:false,error:'Invalid registration'},400);
  let body;try{body=await boundedJson(request);}catch{return json({ok:false,error:'Invalid registration'},400);}
  const email=typeof body?.email==='string'?body.email.trim().toLowerCase():'';
  const name=typeof body?.firstName==='string'?body.firstName.trim():'';
  if(!name||name.length>80||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['en','es'].includes(body.language)||body.consent!==true||body.consentVersion!=='2027-weekly-v1'||body.website)return json({ok:false,error:'Invalid registration'},400);
  if(!allowed.has(email))return blocked();
  let db;
  try{db=makeClient(env.SIGNUP_DB.connectionString);await db.connect();
   await db.query('SELECT public.bonus_campaign_register($1,$2,$3,$4)',[email,name,body.language,body.consentVersion]);
   return json({ok:true,state:'prelaunch_pending_no_email'},202);
  }catch{return blocked();}finally{if(db)await db.end().catch(()=>{});}
 };
}
export default {fetch:createSignupHandler()};
