import {Client} from 'pg';
import {hashActionToken} from './bonus-campaign-subscriber-action-prelaunch.js';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const unavailable=()=>reply({ok:false,error:'Early access unavailable'},503);
async function tokenFrom(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw Error('Invalid content type');
 const reader=request.body?.getReader();if(!reader)throw Error('Missing body');
 const bytes=new Uint8Array(512);let length=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;if(length+value.length>bytes.length){await reader.cancel();throw Error('Too large');}bytes.set(value,length);length+=value.length;}}
 finally{reader.releaseLock();}
 const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).length!==1||typeof b.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(b.token))throw Error('Invalid token');
 return b.token;
}
const string=v=>typeof v==='string'?v:'';
const strings=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[];
export function createEarlyAccessHandler(makeClient=connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:5000})){
 return async(request,env)=>{
  if(new URL(request.url).pathname!=='/api/bonus-campaign/early-access')return reply({ok:false,error:'Not found'},404);
  if(request.method!=='POST')return reply({ok:false,error:'POST required'},405);
  if(env.CAMPAIGN_ENV!=='prelaunch'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true'||env.CAMPAIGN_TEST_EARLY_ACCESS_ENABLED!=='true'||!env.EARLY_DB?.connectionString)return unavailable();
  let token;
  try{token=await tokenFrom(request);}catch{return reply({ok:false,error:'Invalid early-access link'},400);}
  let db;
  try{
   const digest=await hashActionToken(token);
   db=makeClient(env.EARLY_DB.connectionString);await db.connect();
   const r=await db.query('SELECT public.bonus_campaign_read_early_pair($1) AS pair',[digest]);
   const p=r.rows[0]?.pair;
   if(p==null)return reply({ok:false,error:'This early-access link is invalid or no longer available'},403);
   if(!Number.isInteger(p.week)||p.week<1||p.week>52||typeof p.couples?.title!=='string'||!p.couples.title.trim()||typeof p.solo?.title!=='string'||!p.solo.title.trim()||typeof p.solo?.activity!=='string'||!p.solo.activity.trim()||typeof p.publicNotBefore!=='string'||!Number.isFinite(Date.parse(p.publicNotBefore))||Date.parse(p.publicNotBefore)<=Date.now())throw Error('Invalid paired content');
   const c=p.couples.content;
   return reply({ok:true,week:p.week,couples:{title:p.couples.title,content:{summary:string(c?.summary),duration:string(c?.duration),budget:string(c?.budget),steps:strings(c?.steps),conversation:strings(c?.conversation),affordableAlternative:string(c?.affordableAlternative)}},solo:{title:p.solo.title,activity:p.solo.activity},publicNotBefore:p.publicNotBefore});
  }catch{return unavailable();}finally{if(db)await db.end().catch(()=>{});}
 };
}
export default {fetch:createEarlyAccessHandler()};
