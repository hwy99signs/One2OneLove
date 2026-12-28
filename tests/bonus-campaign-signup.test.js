import test from 'node:test';
import assert from 'node:assert/strict';
import { createSignupHandler } from '../worker/bonus-campaign-signup-prelaunch.js';
const env={CAMPAIGN_ENV:'prelaunch',CAMPAIGN_OUTBOUND_DISABLED:'true',CAMPAIGN_TEST_SIGNUP_ENABLED:'true',CAMPAIGN_TEST_EMAIL_ALLOWLIST:'test@example.invalid',SIGNUP_DB:{connectionString:'mock'}};
const valid={firstName:'Test',email:'TEST@example.invalid',language:'en',consent:true,consentVersion:'2027-weekly-v1',website:''};
const req=(body=valid,method='POST')=>new Request('https://signup.internal/api/bonus-campaign/subscribe',{method,headers:{'content-type':'application/json'},...(method==='POST'?{body:JSON.stringify(body)}:{})});
function fixture(){const calls=[];return {calls,handler:createSignupHandler(()=>({connect:async()=>{},query:async(...args)=>{calls.push(args)},end:async()=>{}}))}}
test('registration fails closed without explicit gates',async()=>{const f=fixture();for(const k of ['CAMPAIGN_ENV','CAMPAIGN_OUTBOUND_DISABLED','CAMPAIGN_TEST_SIGNUP_ENABLED','CAMPAIGN_TEST_EMAIL_ALLOWLIST','SIGNUP_DB']){assert.equal((await f.handler(req(),{...env,[k]:undefined})).status,503);}assert.equal(f.calls.length,0);});
test('only allowlisted addresses accepted',async()=>{const f=fixture();assert.equal((await f.handler(req({...valid,email:'other@example.invalid'}),env)).status,503);assert.equal(f.calls.length,0);});
test('explicit consent, validation and honeypot required',async()=>{const f=fixture();for(const b of [{...valid,consent:false},{...valid,consentVersion:'wrong'},{...valid,website:'spam'},{...valid,email:'invalid'},{...valid,firstName:''}])assert.equal((await f.handler(req(b),env)).status,400);assert.equal(f.calls.length,0);});
test('test signup writes only through restricted function and never claims email delivery',async()=>{const f=fixture();const r=await f.handler(req(),env);assert.equal(r.status,202);assert.deepEqual(await r.json(),{ok:true,state:'prelaunch_pending_no_email'});assert.deepEqual(f.calls,[['SELECT public.bonus_campaign_register($1,$2,$3,$4)',['test@example.invalid','Test','en','2027-weekly-v1']]]);});
test('non-POST requests denied',async()=>{const f=fixture();assert.equal((await f.handler(req(valid,'GET'),env)).status,405);assert.equal(f.calls.length,0);});
test('oversized request rejected',async()=>{const f=fixture();assert.equal((await f.handler(req({...valid,firstName:'x'.repeat(5000)}),env)).status,400);assert.equal(f.calls.length,0);});
