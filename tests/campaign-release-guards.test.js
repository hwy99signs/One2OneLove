import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignOutboundAllowed,campaignPublicationAllowed,canAdvanceEmailedBonus} from '../worker/campaign-release-guards.js';
const prod={O2OL_DEPLOYMENT_ENV:'production',O2OL_CAMPAIGN_OUTBOUND_ENABLED:'true',O2OL_CAMPAIGN_PUBLICATION_ENABLED:'true'};
const run={mode:'sent',title_mismatch:false};
const total={total:2,sent:2,verified_sent:2,stubbed:0,failed:0};
test('explicit production permission required and preview cannot override it',()=>{for(const env of [{},{...prod,O2OL_DEPLOYMENT_ENV:'prelaunch'},{...prod,O2OL_PRELAUNCH_NO_OUTBOUND:'true'},{...prod,O2OL_CAMPAIGN_OUTBOUND_ENABLED:'false'}]){assert.equal(campaignOutboundAllowed(env),false);assert.equal(canAdvanceEmailedBonus(env,run,total),false)}assert.equal(campaignOutboundAllowed(prod),true);assert.equal(campaignPublicationAllowed({...prod,O2OL_CAMPAIGN_PUBLICATION_ENABLED:'false'}),false);});
test('proof excludes simulations, empty audience, mismatch and missing receipts',()=>{assert.equal(canAdvanceEmailedBonus(prod,run,total),true);for(const t of [{...total,total:0,sent:0,verified_sent:0},{...total,verified_sent:1},{...total,stubbed:1},{...total,failed:1},{...total,sent:1}])assert.equal(canAdvanceEmailedBonus(prod,run,t),false);for(const r of [{...run,mode:'stubbed_prelaunch_no_outbound'},{...run,title_mismatch:true},{}])assert.equal(canAdvanceEmailedBonus(prod,r,total),false);});
