// Invoke the Workers native fetch with its correct receiver, even when passed as a dependency.
// A per-request AbortController avoids depending on the static AbortSignal.timeout implementation.
export async function workerFetch(url,options={}){
 const {timeoutMs=15000,...init}=options;
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 const parent=init.signal;
 const abort=()=>controller.abort();
 if(parent?.aborted)abort();else parent?.addEventListener('abort',abort,{once:true});
 try{return await globalThis.fetch(url,{...init,signal:controller.signal})}
 finally{clearTimeout(timer);parent?.removeEventListener('abort',abort)}
}
