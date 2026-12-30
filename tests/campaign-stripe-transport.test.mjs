import test from 'node:test';
import assert from 'node:assert/strict';
import {stripeWorkerFetch} from '../worker/campaign-stripe-transport.mjs';
test('Stripe native Request transport preserves headers, method, body, no redirect and correct fetch receiver',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async function(request){assert.equal(this,globalThis);assert.ok(request instanceof Request);assert.equal(request.url,'https://api.stripe.com/v1/checkout/sessions');assert.equal(request.method,'POST');assert.equal(request.redirect,'error');assert.equal(request.headers.get('Authorization'),'Bearer synthetic');assert.equal(request.headers.get('Idempotency-Key'),'synthetic-attempt');assert.equal(await request.text(),'mode=subscription');calls++;return Response.json({ok:true});};
  const r=await stripeWorkerFetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer synthetic','Idempotency-Key':'synthetic-attempt','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({mode:'subscription'}),timeoutMs:1000});assert.equal(r.status,200);assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
test('Stripe transport never sends credentials to other origins and never retries a failed write',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{globalThis.fetch=async()=>{calls++;throw new TypeError('Synthetic transport failure');};await assert.rejects(stripeWorkerFetch('https://example.invalid/v1/account',{headers:{Authorization:'Bearer synthetic'}}));assert.equal(calls,0);await assert.rejects(stripeWorkerFetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST'}));assert.equal(calls,1);}finally{globalThis.fetch=original;}
});
