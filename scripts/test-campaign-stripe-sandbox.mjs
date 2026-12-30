import {runSandboxSmoke} from '../worker/campaign-stripe-sandbox-smoke.js';
const r=await runSandboxSmoke(process.env);
console.log('CAMPAIGN_STRIPE_SANDBOX_RESULT '+JSON.stringify(r));
if(r.status!=='passed')process.exitCode=1;
