import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handleCampaignGateway} from '../worker/campaign-service-gateway-production.js';
import {createBillingHandler,subscriptionState} from '../worker/bonus-campaign-billing-production.js';
const base='https://one2onelove.com',root='/api/bonus-campaign',read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('production configs are fail closed, separate bindings and correct F9 hosts',()=>{
 const main=JSON.parse(read('cloudflare/wrangler.production.jsonc'));
 assert.equal(main.name,'one2onelove-launch');assert.equal(main.vars.O2OL_DEPLOYMENT_ENV,'production');
 for(const [k,v] of Object.entries(main.vars))if(k.startsWith('BONUS_CAMPAIGN_'))assert.equal(v,'false',k);
 for(const n of ['campaign-auth','campaign-member','campaign-passport','campaign-admin','campaign-billing','bonus-dates','bonus-campaign-private']){
 const c=JSON.parse(read('cloudflare/wrangler.'+n+'-production.jsonc'));assert.match(c.name,/-production$/);assert.equal(c.vars.CAMPAIGN_ENV,'production');assert.equal(c.workers_dev,false);assert.equal(c.preview_urls,false);assert.ok(!c.routes);assert.ok(!c.triggers);
 for(const [k,v] of Object.entries(c.vars))if(/VERIFIED|ADAPTER_ENABLED|OWNER_APPROVED|LIVE_PAYMENTS_ENABLED/.test(k))assert.equal(v,'false',k);
 assert.ok(main.services.some(x=>x.service===c.name));
 assert.ok(!JSON.stringify(c).includes('-prelaunch'));
 }
 for(const p of ['worker/index-v2.ts','public/_headers']){const c=read(p).split('\n').find(x=>x.includes('form-action'));assert.ok(c.includes('https://evg-user-central-production.hwy99signs.workers.dev'));assert.ok(c.includes('https://ep-hidden-cake-bdxhkhkc.neonauth.c-8.us-east-2.aws.neon.tech'))}
});
test('production gateway ignores sandbox QA and denies payment while locked',async()=>{
 let calls=0;const env={O2OL_DEPLOYMENT_ENV:'production',BONUS_CAMPAIGN_ENABLED:'false',BONUS_CAMPAIGN_SANDBOX_QA_ENABLED:'true',BONUS_BILLING_SERVICE:{async fetch(){calls++;throw Error('unexpected')}}};
 const r=await handleCampaignGateway(new Request(base+root+'/billing/checkout',{method:'POST',headers:{origin:base,authorization:'Bearer synthetic-member-token-12345'}}),env);
 assert.equal(r.status,503);assert.equal(calls,0);
 const h=createBillingHandler(()=>{calls++;throw Error('unexpected')},async()=>{calls++;throw Error('unexpected')});
 assert.equal((await h(new Request('https://billing.internal'+root+'/billing/checkout',{method:'POST'}),{CAMPAIGN_ENV:'production',CAMPAIGN_BILLING_VERIFIED:'false'})).status,503);assert.equal(calls,0);
});
test('live membership cannot be granted by sandbox subscription data',()=>{
 const now=Math.floor(Date.now()/1000),s={livemode:false,id:'sub_synthetic',customer:'cus_synthetic',status:'active',metadata:{venture:'o2ol',campaign:'52-dates-2027',environment:'live'},items:{data:[{price:{id:'price_synthetic'},quantity:1,current_period_end:now+1000}]},latest_invoice:{livemode:false,status:'paid',currency:'usd',amount_paid:599,customer:'cus_synthetic'}};
 assert.equal(subscriptionState(s,'price_synthetic',now),null);const live={...s,livemode:true,latest_invoice:{...s.latest_invoice,livemode:true}};
 assert.equal(subscriptionState(live,'price_synthetic',now).state,'active');assert.equal(subscriptionState({...live,cancel_at_period_end:true},'price_synthetic',now).cancelAtPeriodEnd,true);assert.equal(subscriptionState({...live,latest_invoice:{...live.latest_invoice,amount_paid:1}},'price_synthetic',now).state,'suspended');
});
