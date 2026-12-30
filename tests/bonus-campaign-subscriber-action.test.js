import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createSubscriberActionHandler} from '../worker/bonus-campaign-subscriber-action-prelaunch.js';
const token='A'.repeat(43),hash=createHash('sha256').update(token).digest('hex');
const env={CAMPAIGN_ENV:'prelaunch',CAMPAIGN_OUTBOUND_DISABLED:'true',CAMPAIGN_TEST_ACTIONS_ENABLED:'true',ACTION_DB:{connectionString:'synthetic'}};
function request(path='confirm',method='POST',body=JSON.stringify({token}),type='application/json'){
 return new Request('https://test.invalid/api/bonus-campaign/'+path,{method,headers:{'content-type':type},...(['GET','HEAD'].includes(method)?{}:{body})});
}
function fixture(accepted=true,fail=false){let queries=[],closed=false;const handler=createSubscriberActionHandler(()=>({async connect(){},async query(sql,args){queries.push({sql,args});if(fail)throw Error('private error');return {rows:[{accepted}]};},async end(){closed=true;}}));return {handler,queries,closed:()=>closed};}
test('production and unconfigured action routes fail closed',async()=>{const f=fixture();for(const e of [{},{...env,CAMPAIGN_ENV:'production'},{...env,CAMPAIGN_TEST_ACTIONS_ENABLED:'false'}])assert.equal((await f.handler(request(),e)).status,503);assert.equal(f.queries.length,0);});
test('GET, HEAD and unrelated routes never consume tokens',async()=>{const f=fixture();assert.equal((await f.handler(request('confirm','GET'),env)).status,405);assert.equal((await f.handler(request('unsubscribe','HEAD'),env)).status,405);assert.equal((await f.handler(request('other'),env)).status,404);assert.equal(f.queries.length,0);});
test('confirmation sends only SHA-256 digest and explicit purpose to database',async()=>{const f=fixture();const r=await f.handler(request(),env);assert.deepEqual(f.queries[0],{sql:'SELECT public.bonus_campaign_consume_action_token($1,$2) AS accepted',args:['confirm',hash]});assert.deepEqual(await r.json(),{ok:true,state:'confirmed'});assert.equal(f.closed(),true);assert.equal(r.headers.get('cache-control'),'no-store');});
test('unsubscribe uses separate action scope',async()=>{const f=fixture();const r=await f.handler(request('unsubscribe'),env);assert.deepEqual(f.queries[0].args,['unsubscribe',hash]);assert.deepEqual(await r.json(),{ok:true,state:'unsubscribed'});});
test('invalid or extra fields and oversized bodies fail before DB access',async()=>{const f=fixture();for(const b of [JSON.stringify({token:'bad'}),JSON.stringify({token,subscriberId:'forged'}),JSON.stringify({token:'A'.repeat(600)}),'not JSON','null'])assert.equal((await f.handler(request('confirm','POST',b),env)).status,400);assert.equal((await f.handler(request('confirm','POST',JSON.stringify({token}),'text/plain'),env)).status,400);assert.equal(f.queries.length,0);});
test('invalid or reused tokens return generic failure',async()=>{const f=fixture(false);assert.equal((await f.handler(request(),env)).status,400);assert.equal(f.closed(),true);});
test('database errors hide internal details',async()=>{const f=fixture(true,true);const r=await f.handler(request(),env);assert.equal(r.status,503);assert.equal((await r.text()).includes('private error'),false);assert.equal(f.closed(),true);});
