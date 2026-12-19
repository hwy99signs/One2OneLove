// Shared English prelaunch account service. Never bind this adapter to production without owner approval.
const cookieName='__Host-alpha-intl-session';
const tokenPattern=/^[0-9a-f]{64}$/;
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const cookie=(value,max)=>cookieName+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+max;
export const getToken=req=>{const value=(req.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);return tokenPattern.test(value||'')?value:''};
async function account(env,req,action,body={},token=''){
 if(!env.SHARED_PRELAUNCH_ACCOUNTS)return {status:503,data:{error:'unavailable'}};
 const headers={'content-type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const ip=req.headers.get('CF-Connecting-IP');if(ip)headers['CF-Connecting-IP']=ip;
 const response=await env.SHARED_PRELAUNCH_ACCOUNTS.fetch(new Request('https://alpha-numeric-prelaunch.hwy99signs.workers.dev/mp/api',{method:'POST',headers,body:JSON.stringify({action,...body})}));
 return {status:response.status,data:await response.json()};
}
function errorCode(status,message){if(status===429)return 'rateLimit';if(status===409)return 'nameTaken';if(status===401)return /incorrect/i.test(message||'')?'wrongCredentials':'sessionExpired';if(status>=500)return 'unavailable';return 'invalidAccount'}
export async function handleAccount(req,env){
 const path=new URL(req.url).pathname,token=getToken(req);
 try{
 if(path==='/api/account'&&req.method==='GET'){
  if(!token)return json({player:null});
  const r=await account(env,req,'me',{},token);
  if(r.status===401)return json({player:null},200,{'set-cookie':cookie('',0)});
  if(r.status!==200)return json({error:errorCode(r.status,r.data.error)},r.status);
  return json({player:r.data.player});
 }
 if(path==='/api/account/directory'&&req.method==='GET'){
  if(!token)return json({error:'sessionExpired'},401);
  const search=(new URL(req.url).searchParams.get('q')||'').slice(0,24);
  const r=await account(env,req,'directory',{search,offset:0},token);
  if(r.status!==200)return json({error:errorCode(r.status,r.data.error)},r.status);
  return json({players:Array.isArray(r.data.players)?r.data.players.map(p=>({name:p.name})):[],total:r.data.total||0});
 }
 if(req.method!=='POST')return json({error:'method'},405);
 if(req.headers.get('Origin')!==new URL(req.url).origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'forbidden'},403);
 const raw=await req.text();if(raw.length>2048)return json({error:'invalidAccount'},413);let b;try{b=JSON.parse(raw)}catch{return json({error:'invalidAccount'},400)}
 if(path==='/api/account/logout'){
  if(token){const r=await account(env,req,'logout',{},token);if(![200,401].includes(r.status))return json({error:'unavailable'},503)}
  return json({player:null},200,{'set-cookie':cookie('',0)});
 }
 if(path!=='/api/account'||!['login','register'].includes(b?.action))return json({error:'invalidAccount'},400);
 const name=typeof b.name==='string'?b.name.trim():'',password=typeof b.password==='string'?b.password:'';
 if(!/^[A-Za-z0-9_ -]{3,24}$/.test(name)||password.length<8||password.length>15||(b.action==='register'&&password!==b.confirm))return json({error:'invalidAccount'},400);
 const r=await account(env,req,b.action,{name,password});
 if(r.status!==200)return json({error:errorCode(r.status,r.data.error)},r.status);
 if(!tokenPattern.test(r.data.token||'')||!r.data.player?.id)return json({error:'unavailable'},503);
 return json({player:r.data.player},200,{'set-cookie':cookie(r.data.token,604800)});
 }catch{return json({error:'unavailable'},503)}
}
