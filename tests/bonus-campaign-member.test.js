import test from 'node:test';
import assert from 'node:assert/strict';
import {createMemberHandler} from '../worker/bonus-campaign-member-prelaunch.js';
const token='Bearer test-token-for-synthetic-identity';
const request=(auth=token,method='GET',path='/api/bonus-campaign/membership/status')=>new Request('https://test.invalid'+path,{method,headers:auth?{authorization:auth,'x-user-id':'forged-user'}:{}});
function fixture(changes={},access={available:true,plan:'premium',features:['couples_dates','amora_expanded']}){
 let queries=[],identityCalls=0;
 const env={CAMPAIGN_ENV:'prelaunch',CAMPAIGN_OUTBOUND_DISABLED:'true',CAMPAIGN_IDENTITY_VERIFIED:'true',EVG_EXPECTED_ISSUER:'test-issuer',MEMBER_DB:{connectionString:'test-only'},EVG_IDENTITY_SERVICE:{async fetch(){identityCalls++;return Response.json({active:true,issuer:'test-issuer',audience:'one2onelove-campaign-prelaunch',subject:'verified-subject',expiresAt:Math.floor(Date.now()/1000)+60,...changes});}}};
 const handler=createMemberHandler(()=>({async connect(){},async query(sql,args){queries.push({sql,args});return {rows:[{access}]};},async end(){}}));
 return {env,handler,queries,identityCalls:()=>identityCalls};
}
test('unconfigured or production deployment fails closed',async()=>{const f=fixture();for(const env of [{},{...f.env,CAMPAIGN_ENV:'production'},{...f.env,CAMPAIGN_IDENTITY_VERIFIED:'false'}])assert.equal((await f.handler(request(),env)).status,503);assert.equal(f.identityCalls(),0);});
test('anonymous and write requests rejected',async()=>{const f=fixture();assert.equal((await f.handler(request(''),f.env)).status,401);assert.equal((await f.handler(request(token,'POST'),f.env)).status,405);assert.equal(f.queries.length,0);});
test('wrong issuer, audience, expiry, or revoked session rejected',async()=>{for(const changes of [{issuer:'wrong'},{audience:'wrong'},{expiresAt:0},{active:false},{subject:''}]){const f=fixture(changes);assert.equal((await f.handler(request(),f.env)).status,401);assert.equal(f.queries.length,0);}});
test('verified identity alone selects member access; never creates dating profile',async()=>{const f=fixture();const r=await f.handler(request(),f.env);assert.deepEqual(f.queries[0].args,['verified-subject']);assert.deepEqual(await r.json(),{ok:true,available:true,plan:'premier',features:['couples_dates','amora_expanded'],datingProfileActivation:false});});
test('inactive or missing membership returns no entitlements',async()=>{const f=fixture({},null);assert.deepEqual(await (await f.handler(request(),f.env)).json(),{ok:true,available:false,plan:null,features:[],datingProfileActivation:false});});
test('unknown feature fails closed',async()=>{const f=fixture({},{available:true,plan:'premium',features:['unknown']});assert.equal((await f.handler(request(),f.env)).status,503);});

test('enrollment uses only trusted central subject and verified email and rejects client body',async()=>{const subject='12345678-1234-4234-8234-123456789abc',email='verified@example.invalid';const f=fixture({subject,verifiedEmail:email,centralMembershipState:'pending'},{available:true,plan:'free',features:['basic_passport']});const url='https://member.internal/api/bonus-campaign/membership/enroll',headers={authorization:token,origin:'https://prelaunch-o2ol-unified-20261030-one2onelove-launch.hwy99signs.workers.dev'};const r=await f.handler(new Request(url,{method:'POST',headers}),f.env);assert.equal(r.status,200);assert.deepEqual(f.queries[0].args,[subject,email]);assert.ok(f.queries[0].sql.includes('sandbox_enroll'));const forged=await f.handler(new Request(url,{method:'POST',headers,body:'{"email":"forged@example.invalid"}'}),f.env);assert.equal(forged.status,403);assert.equal(f.queries.length,1);});
