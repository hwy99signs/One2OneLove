// Runs only in an explicitly selected Stripe sandbox, using dedicated CI secrets.
export async function runSandboxSmoke(env,fetcher=fetch){
 const key=env.STRIPE_CAMPAIGN_SANDBOX_SECRET_KEY||'',account=env.STRIPE_CAMPAIGN_SANDBOX_ACCOUNT_ID||'',priceId=env.STRIPE_CAMPAIGN_SANDBOX_PRICE_ID||'',runId=env.GITHUB_RUN_ID||'manual',attempt=env.GITHUB_RUN_ATTEMPT||'1';
 const checks={credential:false,account:false,price:false,customer:false,paymentMethod:false,subscription:false,invoicePaid:false,subscriptionCanceled:false,customerDeleted:false,cleanup:false};
 if(!key||!account||!priceId)return {status:'blocked',reason:'dedicated_sandbox_configuration_missing',checks};
 if(!/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key)||!/^acct_[A-Za-z0-9]+$/.test(account)||!/^price_[A-Za-z0-9]+$/.test(priceId)||!/^[A-Za-z0-9_-]{1,80}$/.test(runId)||!/^[0-9]{1,10}$/.test(attempt))return {status:'blocked',reason:'not_valid_sandbox_configuration',checks};
 checks.credential=true;let stage='account',customerId=null,subId=null;
 const call=async(method,path,params,op)=>{
  const headers={authorization:'Bearer '+key,'Stripe-Version':'2026-12-16.endive'};
  let body;
  if(params){headers['content-type']='application/x-www-form-urlencoded';body=new URLSearchParams(params);}
  if(method==='POST')headers['Idempotency-Key']='o2ol-campaign-qa-'+runId+'-'+attempt+'-'+op;
  const r=await fetcher('https://api.stripe.com/v1'+path,{method,headers,...(body?{body}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('provider_rejected');
  return await r.json();
 };
 const requireTest=(o,pattern)=>{if(o?.livemode!==false||!pattern.test(o.id||''))throw Error('unexpected_provider_object');return o;};
 try{
  const a=await call('GET','/account');if(a.id!==account)throw Error('wrong_account');checks.account=true;
  stage='price';const p=requireTest(await call('GET','/prices/'+priceId),/^price_[A-Za-z0-9]+$/);
  if(p.id!==priceId||p.active!==true||p.currency!=='usd'||p.unit_amount!==599||p.type!=='recurring'||p.recurring?.interval!=='month'||p.recurring?.interval_count!==1||p.recurring?.usage_type!=='licensed')throw Error('wrong_price');
  checks.price=true;
  stage='customer';const c=requireTest(await call('POST','/customers',{name:'One2OneLove campaign sandbox QA','metadata[qa_run]':runId,'metadata[environment]':'sandbox'},'customer'),/^cus_[A-Za-z0-9]+$/);
  customerId=c.id;checks.customer=true;
  stage='payment_method';const pm=requireTest(await call('POST','/payment_methods/pm_card_visa/attach',{customer:customerId},'payment-method'),/^pm_[A-Za-z0-9_]+$/);
  if(pm.customer!==customerId)throw Error('wrong_customer');checks.paymentMethod=true;
  stage='subscription';const sub=requireTest(await call('POST','/subscriptions',{customer:customerId,'items[0][price]':priceId,default_payment_method:pm.id,collection_method:'charge_automatically',payment_behavior:'error_if_incomplete','expand[]':'latest_invoice','metadata[qa_run]':runId,'metadata[environment]':'sandbox'},'subscription'),/^sub_[A-Za-z0-9]+$/);
  subId=sub.id;checks.subscription=sub.status==='active'&&sub.customer===customerId&&sub.items?.data?.length===1&&sub.items.data[0].price?.id===priceId;
  stage='invoice';const inv=sub.latest_invoice;
  checks.invoicePaid=checks.subscription&&inv?.livemode===false&&inv.status==='paid'&&inv.currency==='usd'&&inv.amount_paid===599&&inv.amount_remaining===0&&inv.customer===customerId;
  if(!checks.invoicePaid)throw Error('invoice_not_verified');
 }catch{ /* Only sanitized stage is reported. Never log provider body, credentials or identifiers. */ }
 finally{
  // Only clean up IDs returned from this verified sandbox run. Stripe customer deletion also cancels subscriptions if creation returned an ambiguous result.
  if(subId){try{const canceled=requireTest(await call('DELETE','/subscriptions/'+subId),/^sub_[A-Za-z0-9]+$/);checks.subscriptionCanceled=canceled.id===subId&&canceled.status==='canceled';}catch{}}
  if(customerId){try{const deleted=await call('DELETE','/customers/'+customerId);checks.customerDeleted=deleted?.id===customerId&&deleted?.object==='customer'&&deleted?.deleted===true;}catch{}}
  checks.cleanup=checks.customerDeleted&&(!subId||checks.subscriptionCanceled);
 }
 return {status:checks.invoicePaid&&checks.cleanup?'passed':'failed',reason:checks.invoicePaid?(checks.cleanup?'sandbox_invoice_paid_subscription_canceled_customer_deleted':'sandbox_cleanup_unverified'):'failed_at_'+stage,checks};
}
