import test from 'node:test';
import assert from 'node:assert/strict';
import {runSandboxSmoke} from '../worker/campaign-stripe-sandbox-smoke.js';
const env={STRIPE_CAMPAIGN_SANDBOX_SECRET_KEY:'sk_'+'test_synthetic',STRIPE_CAMPAIGN_SANDBOX_ACCOUNT_ID:'acct_sandbox',STRIPE_CAMPAIGN_SANDBOX_PRICE_ID:'price_test',GITHUB_RUN_ID:'123',GITHUB_RUN_ATTEMPT:'1'};
function fixture(overrides={}){
 const calls=[];
 const responses={
 '/v1/account':{id:'acct_sandbox'},
 '/v1/prices/price_test':{id:'price_test',livemode:false,active:true,currency:'usd',unit_amount:599,type:'recurring',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}},
 '/v1/customers':{id:'cus_test',livemode:false},
 '/v1/payment_methods/pm_card_visa/attach':{id:'pm_test',livemode:false,customer:'cus_test'},
 '/v1/subscriptions':{id:'sub_test',livemode:false,status:'active',customer:'cus_test',items:{data:[{price:{id:'price_test'}}]},latest_invoice:{livemode:false,status:'paid',currency:'usd',amount_paid:599,amount_remaining:0,customer:'cus_test'}},
 '/v1/subscriptions/sub_test':{id:'sub_test',livemode:false,status:'canceled'},
 '/v1/customers/cus_test':{id:'cus_test',object:'customer',deleted:true},...overrides};
 return {calls,fetcher:async(url,options)=>{calls.push({path:new URL(url).pathname,method:options.method,body:options.body});const p=responses[new URL(url).pathname];return Response.json(p||{},{status:p?200:404});}};
}
test('missing credentials and live keys never reach Stripe',async()=>{const f=fixture();for(const e of [{},{...env,STRIPE_CAMPAIGN_SANDBOX_SECRET_KEY:'sk_'+'live_synthetic'}])assert.equal((await runSandboxSmoke(e,f.fetcher)).status,'blocked');assert.equal(f.calls.length,0);});
test('wrong account or live/wrong price makes no mutations',async()=>{for(const patch of [{'/v1/account':{id:'acct_wrong'}},{'/v1/prices/price_test':{id:'price_test',livemode:true}},{'/v1/prices/price_test':{id:'price_test',livemode:false,active:true,currency:'usd',unit_amount:500,type:'recurring',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}}}]){const f=fixture(patch);assert.equal((await runSandboxSmoke(env,f.fetcher)).status,'failed');assert.ok(f.calls.every(c=>c.method==='GET'));}});
test('sandbox test creates a test subscription, verifies paid $5.99 invoice and cancels it',async()=>{const f=fixture();const r=await runSandboxSmoke(env,f.fetcher);assert.equal(r.status,'passed');assert.equal(r.checks.invoicePaid,true);assert.equal(r.checks.cleanup,true);assert.equal(r.checks.subscriptionCanceled,true);assert.equal(r.checks.customerDeleted,true);assert.deepEqual(f.calls.slice(-2).map(c=>[c.method,c.path]),[['DELETE','/v1/subscriptions/sub_test'],['DELETE','/v1/customers/cus_test']]);assert.equal(f.calls.find(c=>c.path==='/v1/customers').body.has('email'),false);});
test('unpaid invoice is failure and still cancels test subscription',async()=>{const f=fixture({'/v1/subscriptions':{id:'sub_test',livemode:false,status:'incomplete',customer:'cus_test',latest_invoice:{status:'open',livemode:false}}});const r=await runSandboxSmoke(env,f.fetcher);assert.equal(r.status,'failed');assert.equal(r.checks.cleanup,true);});

test('payment-method failure still deletes synthetic sandbox customer',async()=>{const f=fixture({'/v1/payment_methods/pm_card_visa/attach':null});const r=await runSandboxSmoke(env,f.fetcher);assert.equal(r.status,'failed');assert.equal(r.checks.customerDeleted,true);assert.equal(r.checks.cleanup,true);assert.equal(f.calls.at(-1).path,'/v1/customers/cus_test');});
test('customer deletion failure blocks a passing report',async()=>{const f=fixture({'/v1/customers/cus_test':{id:'cus_wrong',object:'customer',deleted:true}});const r=await runSandboxSmoke(env,f.fetcher);assert.equal(r.status,'failed');assert.equal(r.checks.invoicePaid,true);assert.equal(r.checks.subscriptionCanceled,true);assert.equal(r.checks.customerDeleted,false);assert.equal(r.checks.cleanup,false);});
test('cancellation failure still attempts customer deletion but blocks passing report',async()=>{const f=fixture({'/v1/subscriptions/sub_test':null});const r=await runSandboxSmoke(env,f.fetcher);assert.equal(r.status,'failed');assert.equal(r.checks.customerDeleted,true);assert.equal(r.checks.subscriptionCanceled,false);assert.equal(r.checks.cleanup,false);});
