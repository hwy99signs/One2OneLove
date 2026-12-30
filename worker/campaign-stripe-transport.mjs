// Dedicated Stripe transport. Construct a standard Request before invoking the
// Worker-native fetch, rather than passing a separate init through the service
// binding runtime. No retries of payment mutations and no credential logging.
export async function stripeWorkerFetch(url,options={}){
 const {timeoutMs=15000,...init}=options;
 if(new URL(url).origin!=='https://api.stripe.com')throw Error('Unexpected Stripe origin');
 const controller=new AbortController();
 const parent=init.signal;
 const abort=()=>controller.abort();
 if(parent?.aborted)abort();else parent?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,timeoutMs);
 try{
  let request;
  try{request=new Request(url,{...init,redirect:'error',signal:controller.signal});}
  catch{const e=new Error('Stripe request construction failed');e.name='StripeRequestConstructionError';throw e;}
  return await globalThis.fetch(request);
 }finally{clearTimeout(timer);parent?.removeEventListener('abort',abort);}
}
