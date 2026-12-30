import {workerFetch} from './campaign-worker-fetch.mjs';
// Fixed, read-only connectivity proof. Never accepts member IDs or writes records.
const PATH='/v1/internal/connection-proof';
const specs={
 billing:{binding:'BILLING_DB',role:'bonus_campaign_billing_gateway',functions:['public.bonus_campaign_sandbox_member(text,text,jsonb)','public.bonus_campaign_sandbox_apply_event(text,text,bigint,jsonb)'],table:'public.bonus_campaign_sandbox_memberships',query:"SELECT public.bonus_campaign_sandbox_member(NULL,'status','{}'::jsonb) IS NULL AS denied"},
 member:{binding:'MEMBER_DB',role:'bonus_campaign_member_lookup',functions:['public.bonus_campaign_member_access(text)'],table:'public.bonus_campaign_member_entitlements',query:"SELECT COALESCE((public.bonus_campaign_member_access(NULL)->>'available')::boolean,false)=false AS denied"},
 passport:{binding:'PASSPORT_DB',role:'bonus_campaign_passport_gateway',functions:['public.bonus_campaign_passport_operation(text,text,text,integer,date,text)'],table:'public.bonus_campaign_experiences',query:"SELECT public.bonus_campaign_passport_operation(NULL,'couples','status',NULL,NULL,NULL) IS NULL AS denied"},
 private:{binding:'PRIVATE_DB',role:'bonus_campaign_private_gateway',functions:['public.bonus_campaign_private_operation(text,text,text,jsonb)'],table:'public.bonus_campaign_private_journal',query:"SELECT public.bonus_campaign_private_operation(NULL,'couples','journal_list','{}'::jsonb) IS NULL AS denied"},
 admin:{binding:'ADMIN_DB',role:'bonus_campaign_admin_gateway',functions:['public.bonus_campaign_admin_operation(text,text,text,uuid,text)','public.bonus_campaign_sandbox_billing_report(text,text,text,uuid)'],table:'public.bonus_campaign_admin_activity',query:"SELECT public.bonus_campaign_admin_operation(NULL,NULL,NULL,NULL,'readiness_read') IS NULL AS denied"}
};
const response=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
const expectedAccount='acct_1Us6EzCp3TjH4wZy',expectedPrice='price_1Us6f6Cp3TjH4wZykT8iOOkR',expectedProduct='prod_VtuUp7sZxndrIN';
const webhookUrl='https://prelaunch-o2ol-unified-20261030-one2onelove-launch.hwy99signs.workers.dev/api/bonus-campaign/billing/webhook';
const requiredEvents=['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed','charge.refunded','charge.dispute.created','radar.early_fraud_warning.created'];
export async function stripeReadProof(env,fetcher=workerFetch){
 const result={testCredential:false,configuredAccountMatches:false,configuredPriceMatches:false,accountReadSucceeded:false,accountHttpStatus:null,accountFailure:null,accountTransportFailure:null,accountMatches:false,priceReadSucceeded:false,priceMatches:false,productMatches:false,webhookSecretPresent:false,webhookConfigured:false,portalConfigured:false};
 const key=env.STRIPE_CAMPAIGN_SANDBOX_SECRET_KEY||'',account=env.STRIPE_CAMPAIGN_SANDBOX_ACCOUNT_ID,price=env.STRIPE_CAMPAIGN_SANDBOX_PRICE_ID;
 result.testCredential=/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key);
 result.webhookSecretPresent=typeof env.STRIPE_CAMPAIGN_SANDBOX_WEBHOOK_SECRET==='string'&&env.STRIPE_CAMPAIGN_SANDBOX_WEBHOOK_SECRET.startsWith('whsec_');
 result.configuredAccountMatches=account===expectedAccount;result.configuredPriceMatches=price===expectedPrice;
 if(!result.testCredential||!result.configuredAccountMatches||!result.configuredPriceMatches)return result;
 const get=async path=>{const r=await fetcher('https://api.stripe.com/v1'+path,{method:'GET',headers:{authorization:'Bearer '+key,'Stripe-Version':'2026-12-16.endive'},redirect:'error',timeoutMs:10000});if(path==='/account')result.accountHttpStatus=r.status;if(!r.ok){if(path==='/account'){const j=await r.json().catch(()=>null);const code=j?.error?.code,type=j?.error?.type;result.accountFailure=['api_key_expired','invalid_api_key','permission_denied','api_version_invalid','invalid_api_version','account_invalid'].includes(code)?code:['invalid_request_error','authentication_error','api_error','permission_error'].includes(type)?type:'http_error';}throw Error('read failed')}return r.json()};
 try{const a=await get('/account');result.accountReadSucceeded=true;result.accountMatches=a.id===account;if(!result.accountMatches){result.accountFailure='account_mismatch';return result;}}catch(e){if(!result.accountFailure){result.accountFailure='network_or_response_failure';const msg=String(e?.message||'');result.accountTransportFailure=e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':/illegal invocation|invalid this|incompatible receiver/i.test(msg)?'illegal_invocation':/timeout is not a function|AbortSignal|AbortController/i.test(msg)?'abort_signal_unsupported':/network|fetch failed|connection|socket|dns/i.test(msg)?'network_error':/unexpected token|json|parse/i.test(msg)?'response_parse_error':e?.name==='TypeError'?'type_error':'other';}return result}
 try{const p=await get('/prices/'+price);result.priceReadSucceeded=true;result.priceMatches=p.id===price&&p.livemode===false&&p.active===true&&p.currency==='usd'&&p.unit_amount===599&&p.recurring?.interval==='month'&&p.recurring?.interval_count===1&&p.recurring?.usage_type==='licensed'&&p.product===expectedProduct;}catch{}
 try{const p=await get('/products/'+expectedProduct);result.productMatches=p.id===expectedProduct&&p.livemode===false&&p.active===true&&p.default_price===price&&p.metadata?.venture==='o2ol'&&p.metadata?.campaign==='52-dates-2027'&&p.metadata?.environment==='sandbox';}catch{}
 try{const w=await get('/webhook_endpoints?limit=100');result.webhookConfigured=Array.isArray(w.data)&&w.data.some(x=>x.livemode===false&&x.url===webhookUrl&&x.status==='enabled'&&requiredEvents.every(e=>x.enabled_events?.includes(e)));}catch{}
 try{const p=await get('/billing_portal/configurations?active=true&limit=100');result.portalConfigured=Array.isArray(p.data)&&p.data.some(x=>x.livemode===false&&x.active===true&&x.features?.payment_method_update?.enabled===true&&x.features?.subscription_cancel?.enabled===true);}catch{}
 return result;
}
export async function connectionProof(request,env,kind,makeClient,fetcher=workerFetch){
 const url=new URL(request.url);if(url.pathname!==PATH)return null;
 const spec=specs[kind];
 if(!spec||url.origin!=='https://'+kind+'.internal'||request.method!=='GET'||env.CAMPAIGN_ENV!=='prelaunch'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true')return response({ok:false},404);
 const checks={connected:false,roleMatches:false,databaseMatches:false,functionsExecutable:false,rawTableDenied:false,missingIdentityDenied:false};let db;
 try{if(!env[spec.binding]?.connectionString)throw Error();db=makeClient(env[spec.binding].connectionString);await db.connect();checks.connected=true;
 const q=await db.query("SELECT current_user=$1 AS role_matches,current_database()='one2onelove' AS database_matches,NOT has_table_privilege(current_user,$2,'SELECT') AS raw_denied,NOT EXISTS(SELECT 1 FROM unnest($3::text[]) f(name) WHERE NOT has_function_privilege(current_user,f.name,'EXECUTE')) AS funcs",[spec.role,spec.table,spec.functions]);const r=q.rows[0];checks.roleMatches=r?.role_matches===true;checks.databaseMatches=r?.database_matches===true;checks.functionsExecutable=r?.funcs===true;checks.rawTableDenied=r?.raw_denied===true;if(checks.roleMatches&&checks.databaseMatches&&checks.functionsExecutable&&checks.rawTableDenied){const p=await db.query(spec.query);checks.missingIdentityDenied=p.rows[0]?.denied===true;}}catch{}finally{if(db)await db.end().catch(()=>{})}
 const ok=Object.values(checks).every(Boolean);
 const stripe=kind==='billing'&&ok?await stripeReadProof(env,fetcher):undefined;
 return response({ok,checks,...(stripe?{stripe}:{})},ok?200:503);
}
