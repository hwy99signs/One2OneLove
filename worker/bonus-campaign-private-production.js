import {Client} from 'pg';
import {connectionProof} from './campaign-connection-proof.js';
const MAX=10*1024*1024;
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const types=new Set(['image/jpeg','image/png','image/webp']);
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
async function bounded(request,max){
 const reader=request.body?.getReader();if(!reader)throw Error('missing body');
 const data=new Uint8Array(max);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>max){await reader.cancel();throw Error('too large');}data.set(value,n);n+=value.length;}}finally{reader.releaseLock();}
 return data.subarray(0,n);
}
export function validPhoto(bytes,type){
 const b=bytes;const ascii=(i,n)=>String.fromCharCode(...b.slice(i,i+n));
 if(!types.has(type)||b.length<16||b.length>MAX)return false;
 if(type==='image/jpeg')return b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217;
 if(type==='image/png')return [137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x)&&ascii(12,4)==='IHDR';
 return ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(ascii(12,4));
}
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
export function createPrivateHandler(makeClient=connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:5000})){
 return async(request,env)=>{
  const proof=await connectionProof(request,env,'private',makeClient);if(proof)return proof;
  const path=new URL(request.url).pathname;
  if(path==='/health'&&request.method==='GET')return reply(200,{ok:true,environment:env.CAMPAIGN_ENV==='production'?'production':'unavailable',storageBound:!!env.CAMPAIGN_PRIVATE_MEDIA,dbBound:!!env.PRIVATE_DB?.connectionString,identityVerified:env.CAMPAIGN_IDENTITY_VERIFIED==='true',activated:false});
  const m=path.match(/^\/api\/bonus-campaign\/(couples|solo)\/(journal|photos)(?:\/(week\/([1-9]|[1-4][0-9]|5[0-2])|([0-9a-f-]{36})))?$/);
  if(!m)return reply(404,{ok:false,error:'Not found'});
  const [,track,kind,suffix,week,id]=m,method=request.method;
  const action=kind==='journal'&&!suffix?(method==='GET'?'journal_list':method==='POST'?'journal_create':null):kind==='photos'?(week&&method==='POST'?'photo_reserve':id&&uuid.test(id)&&method==='GET'?'photo_read':!suffix&&method==='GET'?'photo_list':null):null;
  if(!action)return reply(405,{ok:false,error:'Method not allowed'});
  if(env.CAMPAIGN_ENV!=='production'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true'||env.CAMPAIGN_IDENTITY_VERIFIED!=='true'||env.CAMPAIGN_PRIVATE_VERIFIED!=='true'||!env.EVG_IDENTITY_SERVICE||!env.EVG_EXPECTED_ISSUER||!env.PRIVATE_DB?.connectionString||!env.CAMPAIGN_PRIVATE_MEDIA)return reply(503,{ok:false,error:'Private memories not activated'});
  const authorization=request.headers.get('authorization')||'';
  if(!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(authorization))return reply(401,{ok:false,error:'Authentication required'});
  let db,subject,objectKey,photoId,reserved=false,stored=false;
  const op=async(action,payload={})=>{const q=await db.query('SELECT public.bonus_campaign_live_private_operation($1,$2,$3,$4::jsonb) AS result',[subject,track,action,JSON.stringify(payload)]);return q.rows[0]?.result||null;};
  try{
   const auth=await env.EVG_IDENTITY_SERVICE.fetch(new Request('https://identity.internal/v1/member/session',{method:'GET',headers:{authorization}}));
   if([401,403].includes(auth.status))return reply(401,{ok:false,error:'Authentication required'});
   if(!auth.ok)throw Error('identity unavailable');
   const u=await auth.json();
   if(u.active!==true||u.issuer!==env.EVG_EXPECTED_ISSUER||u.audience!=='one2onelove-campaign-production'||typeof u.subject!=='string'||!u.subject.trim()||u.subject.length>255||!Number.isSafeInteger(u.expiresAt)||u.expiresAt<=Math.floor(Date.now()/1000))return reply(401,{ok:false,error:'Authentication required'});
   subject=u.subject;db=makeClient(env.PRIVATE_DB.connectionString);await db.connect();
   if(action==='journal_create'){
    let b;try{if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw Error();b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(request,65536)));if(!b||Array.isArray(b)||Object.keys(b).sort().join(',')!=='body,entryDate,heading'||!day(b.entryDate)||typeof b.heading!=='string'||b.heading.trim().length<1||b.heading.trim().length>160||typeof b.body!=='string'||b.body.trim().length<1||b.body.trim().length>10000)throw Error();}catch{return reply(400,{ok:false,error:'Invalid journal entry'});}
    const r=await op(action,{entryDate:b.entryDate,heading:b.heading.trim(),body:b.body.trim()});return r&&uuid.test(r.id)?reply(201,{ok:true,id:r.id}):reply(403,{ok:false,error:'Journal access unavailable'});
   }
   if(action==='journal_list'||action==='photo_list'){
    const r=await op(action);if(!r)return reply(403,{ok:false,error:'Private access unavailable'});
    if(!Array.isArray(r.entries)||r.entries.length>(action==='journal_list'?100:200))throw Error('invalid result');
    const entries=action==='journal_list'?r.entries.map(x=>{if(!uuid.test(x.id)||!day(x.entryDate)||typeof x.heading!=='string'||typeof x.body!=='string')throw Error();return {id:x.id,entryDate:x.entryDate,heading:x.heading,body:x.body};}):r.entries.map(x=>{if(!uuid.test(x.id)||!Number.isInteger(x.week)||x.week<1||x.week>52||!types.has(x.mediaType)||!Number.isInteger(x.bytes)||x.bytes<1||x.bytes>MAX)throw Error();return {id:x.id,week:x.week,mediaType:x.mediaType,bytes:x.bytes,createdAt:x.createdAt};});
    return reply(200,{ok:true,entries});
   }
   if(action==='photo_read'){
    const r=await op(action,{id});if(!r)return reply(404,{ok:false,error:'Photo unavailable'});
    if(r.id!==id||r.objectKey!=='bonus-campaign-production/private/'+id||!types.has(r.mediaType)||!Number.isInteger(r.bytes)||r.bytes<1||r.bytes>MAX||!/^[0-9a-f]{64}$/.test(r.sha256))throw Error();
    const object=await env.CAMPAIGN_PRIVATE_MEDIA.get(r.objectKey);
    if(!object||object.size!==r.bytes||object.httpMetadata?.contentType!==r.mediaType||object.customMetadata?.sha256!==r.sha256)return reply(404,{ok:false,error:'Photo unavailable'});
    return new Response(object.body,{status:200,headers:{...headers,'content-type':r.mediaType,'content-disposition':'inline','content-security-policy':"default-src 'none'; sandbox"}});
   }
   let bytes,type=request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
   try{if(!types.has(type))throw Error();bytes=await bounded(request,MAX);if(!validPhoto(bytes,type))throw Error();}catch{return reply(400,{ok:false,error:'Invalid JPEG, PNG or WebP image; limit 10 MB'});}
   photoId=crypto.randomUUID();const sha256=await hash(bytes);
   const reservation=await op('photo_reserve',{week:Number(week),id:photoId,mediaType:type,bytes:bytes.length,sha256});
   if(!reservation)return reply(403,{ok:false,error:'Released experience and private upload access required'});
   if(reservation.id!==photoId||reservation.objectKey!=='bonus-campaign-production/private/'+photoId)throw Error();
   objectKey=reservation.objectKey;reserved=true;
   await env.CAMPAIGN_PRIVATE_MEDIA.put(objectKey,bytes,{httpMetadata:{contentType:type},customMetadata:{sha256}});
   const fin=await op('photo_finish',{id:photoId,state:'stored'});if(fin?.id!==photoId||fin?.state!=='stored')throw Error();
   stored=true;return reply(201,{ok:true,id:photoId,mediaType:type,bytes:bytes.length});
  }catch{
   if(reserved&&!stored){try{await env.CAMPAIGN_PRIVATE_MEDIA.delete(objectKey);}catch{}try{await op('photo_finish',{id:photoId,state:'failed'});}catch{}}
   return reply(503,{ok:false,error:'Private memories temporarily unavailable'});
  }finally{if(db)await db.end().catch(()=>{});}
 };
}
export default {fetch:createPrivateHandler()};
