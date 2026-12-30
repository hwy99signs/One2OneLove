// Stripe's fixed-origin native Workers transport. Do not pass an AbortSignal
// across the service-binding runtime; a timed-out mutation is never retried here.
export async function stripeWorkerFetch(url,options={}){
 const {timeoutMs=15000,signal,...init}=options;
 const u=new URL(url);
 if(u.origin!=='https://api.stripe.com'||u.username||u.password||!u.pathname.startsWith('/v1/'))throw Error('Unexpected Stripe origin');
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 const headers=new Headers(init.headers);
 let body=init.body;
 if(body instanceof URLSearchParams){body=body.toString();headers.set('content-type','application/x-www-form-urlencoded')}
 let timer;
 try{
  return await Promise.race([
   fetch(u.href,{...init,headers,...(body===undefined?{}:{body}),redirect:'manual'}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(new DOMException('Provider request timed out','TimeoutError')),timeoutMs);})
  ]);
 }finally{clearTimeout(timer)}
}
