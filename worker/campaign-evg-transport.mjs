// F10: fixed-origin EVG OAuth transport for isolated prelaunch Workers.
// Native fetch with no cross-runtime AbortSignal. Never follow redirects or retry a code exchange.
const ISSUER='https://ep-restless-surf-bdhuw1kw.neonauth.c-8.us-east-2.aws.neon.tech/evg_user_central/auth';
const allowed=new Set([ISSUER+'/.well-known/jwks.json',ISSUER+'/oauth2/userinfo',ISSUER+'/oauth2/token']);
export async function evgWorkerFetch(url,options={}){
 const {timeoutMs=12000,signal,...init}=options;
 const u=new URL(url);
 if(!allowed.has(u.href)||u.username||u.password)throw Error('Unexpected EVG endpoint');
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 const headers=new Headers(init.headers);
 let body=init.body;
 if(body instanceof URLSearchParams){body=body.toString();headers.set('content-type','application/x-www-form-urlencoded');}
 let timer;
 try{
  return await Promise.race([
   fetch(u.href,{...init,headers,...(body===undefined?{}:{body}),redirect:'manual'}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(new DOMException('EVG request timed out','TimeoutError')),timeoutMs);})
  ]);
 }finally{clearTimeout(timer)}
}
