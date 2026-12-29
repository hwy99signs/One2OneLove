// Isolated EVG campaign OAuth callback reservation. No credentials, token exchange, or session creation.
const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(env.CAMPAIGN_ENV!=='prelaunch'||url.origin!==env.CAMPAIGN_AUTH_ORIGIN)return reply({ok:false,error:'Not found'},404);
 if(request.method!=='GET')return reply({ok:false,error:'Method not allowed'},405);
 if(url.pathname==='/health')return reply({ok:true,platform:env.CAMPAIGN_PLATFORM,environment:'prelaunch',oauth:'staged',loginEnabled:false,callbackEnabled:false});
 if(url.pathname==='/evg-auth/start'||url.pathname==='/evg-auth/callback')return reply({ok:false,error:'Central sign-in is staged but not activated'},503);
 return reply({ok:false,error:'Not found'},404);
}};
