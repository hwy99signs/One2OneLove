import { Client } from 'pg';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const unavailable=()=>reply({ok:false,error:'Subscriber action unavailable'},503);
const routes=new Map([['/api/bonus-campaign/confirm','confirm'],['/api/bonus-campaign/unsubscribe','unsubscribe']]);
async function readToken(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw Error('Invalid content type');
 const reader=request.body?.getReader();if(!reader)throw Error('Missing body');
 const bytes=new Uint8Array(512);let length=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;if(length+value.length>bytes.length){await reader.cancel();throw Error('Too large');}bytes.set(value,length);length+=value.length;}}
 finally{reader.releaseLock();}
 const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==1||typeof value.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.token))throw Error('Invalid token');
 return value.token;
}
export async function hashActionToken(token){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
export function createSubscriberActionHandler(makeClient=connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:5000})){
 return async (request,env)=>{
  const purpose=routes.get(new URL(request.url).pathname);
  if(!purpose)return reply({ok:false,error:'Not found'},404);
  if(request.method!=='POST')return reply({ok:false,error:'POST required'},405);
  if(env.CAMPAIGN_ENV!=='prelaunch'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true'||env.CAMPAIGN_TEST_ACTIONS_ENABLED!=='true'||!env.ACTION_DB?.connectionString)return unavailable();
  let token;
  try{token=await readToken(request);}catch{return reply({ok:false,error:'Invalid subscriber action'},400);}
  let db;
  try{
   const digest=await hashActionToken(token);
   db=makeClient(env.ACTION_DB.connectionString);await db.connect();
   const result=await db.query('SELECT public.bonus_campaign_consume_action_token($1,$2) AS accepted',[purpose,digest]);
   if(typeof result.rows[0]?.accepted!=='boolean')throw Error('Invalid response');
   if(!result.rows[0].accepted)return reply({ok:false,error:'This link is invalid or no longer available'},400);
   return reply({ok:true,state:purpose==='confirm'?'confirmed':'unsubscribed'});
  }catch{return unavailable();}finally{if(db)await db.end().catch(()=>{});}
 };
}
export default {fetch:createSubscriberActionHandler()};
