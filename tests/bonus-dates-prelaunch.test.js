import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../worker/bonus-dates-prelaunch.js';

const env={BONUS_DB:{connectionString:'test-only'}};
function fixture(rows=[],fail=false){
  let closed=false, calls=0;
  const handler=createHandler(()=>({
    async connect(){if(fail)throw new Error('private error');},
    async query(sql){calls++;assert.equal(sql,'SELECT week, title, content, published_at, solo_title, solo_activity FROM public.bonus_campaign_paired_public ORDER BY week');return {rows};},
    async end(){closed=true;}
  }));
  return {handler,closed:()=>closed,calls:()=>calls};
}
const request=(path='/api/bonus-dates-2027',method='GET')=>new Request('https://campaign.test'+path,{method});
test('no unreleased content is returned by an empty public view',async()=>{
  const f=fixture();const r=await f.handler(request(),env);
  assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.deepEqual(await r.json(),{ok:true,total:52,released:0,ideas:[]});assert.equal(f.closed(),true);
});
test('published records contain only allowlisted fields',async()=>{
  const f=fixture([{week:1,title:'Sample released date',solo_title:'Sample solo date',solo_activity:'Sample solo activity',content:{summary:'Sample',internal:'private'},published_at:'2027-01-04T14:00:00Z',privateField:'hidden'}]);
  const r=await f.handler(request(),env);const body=await r.json();
  assert.equal(body.released,1);assert.deepEqual(body.ideas[0].solo,{title:'Sample solo date',activity:'Sample solo activity'});assert.equal(body.ideas[0].content.summary,'Sample');assert.equal('internal' in body.ideas[0].content,false);assert.equal('privateField' in body.ideas[0],false);
});
test('all non-GET operations are blocked before DB access',async()=>{
  const f=fixture();for(const method of ['POST','PUT','PATCH','DELETE']) assert.equal((await f.handler(request(undefined,method),env)).status,405);
  assert.equal(f.calls(),0);
});
test('missing binding and database errors fail closed',async()=>{
  const f=fixture([],true);assert.equal((await f.handler(request(),{})).status,503);
  const r=await f.handler(request(),env);assert.equal(r.status,503);assert.equal((await r.text()).includes('private error'),false);assert.equal(f.closed(),true);
});
test('admin routes are not exposed',async()=>{const f=fixture();assert.equal((await f.handler(request('/api/admin/schedule'),env)).status,404);assert.equal(f.calls(),0);});
test('health requires a successful DB query',async()=>{const f=fixture();const r=await f.handler(request('/health'),env);assert.equal((await r.json()).database,'connected');assert.equal(f.calls(),1);});

test('missing solo approval data fails closed',async()=>{const f=fixture([{week:1,title:'Couples only',content:{}}]);const r=await f.handler(request(),env);assert.equal(r.status,503);assert.equal((await r.text()).includes('Couples only'),false);});
test('duplicate paired weeks fail closed',async()=>{const row={week:1,title:'Couple',solo_title:'Solo',solo_activity:'Activity'};const f=fixture([row,row]);assert.equal((await f.handler(request(),env)).status,503);});
