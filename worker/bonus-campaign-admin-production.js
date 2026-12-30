// Proposed EPSCIE delegation contract. Not a substitute for a verified EPSCIE session.
import {Client} from 'pg';
import {connectionProof} from './campaign-connection-proof.js';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const paths=new Map([['/api/admin/bonus-campaign/billing-report',{method:'GET',action:'billing_report_read',scope:'campaign:billing:read',field:'billingReport'}],['/api/admin/bonus-campaign/schedule',{method:'GET',action:'schedule_read',scope:'campaign:read',field:'schedule'}],['/api/admin/bonus-campaign/readiness',{method:'GET',action:'readiness_read',scope:'campaign:read',field:'readiness'}],['/api/admin/bonus-campaign/pause',{method:'POST',action:'publication_pause',scope:'campaign:pause',field:'publication'}]]);
const validRef=v=>typeof v==='string'&&v.trim().length>0&&v.length<=255;
export function createCampaignAdminHandler(makeClient=connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:5000})){
 return async(request,env)=>{
  const proof=await connectionProof(request,env,'admin',makeClient);if(proof)return proof;
  const route=paths.get(new URL(request.url).pathname);
  if(!route||new URL(request.url).origin!=='https://admin.internal'||route.method!=='GET')return reply({ok:false,error:'Not found'},404);
  if(request.method!==route.method)return reply({ok:false,error:'Method not allowed'},405);
  if(env.CAMPAIGN_ENV!=='production'||env.CAMPAIGN_OUTBOUND_DISABLED!=='true'||env.EPSCIE_CAMPAIGN_ADMIN_VERIFIED!=='true'||!env.EPSCIE_ADMIN_SERVICE||!env.ADMIN_DB?.connectionString||!env.EPSCIE_ADMIN_ISSUER||!env.CAMPAIGN_ADMIN_ORIGIN)return reply({ok:false,error:'Protected administrative service unavailable'},503);
  if(route.method==='POST'&&(request.headers.get('origin')!==env.CAMPAIGN_ADMIN_ORIGIN||request.body!==null))return reply({ok:false,error:'Invalid control request'},403);
  const assertion=request.headers.get('cf-access-jwt-assertion')||'';
  if(assertion.length>8192||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(assertion))return reply({ok:false,error:'Administrator authentication required'},401);
  let db;
  try{
   const auth=await env.EPSCIE_ADMIN_SERVICE.fetch(new Request('https://epscie.internal/v1/internal/campaign-admin/session',{method:'POST',headers:{'content-type':'application/json','cf-access-jwt-assertion':assertion},body:JSON.stringify({audience:'one2onelove-campaign-production',scope:route.scope})}));
   if([401,403].includes(auth.status))return reply({ok:false,error:'Administrator access denied'},403);
   if(!auth.ok)throw Error('EPSCIE unavailable');
   const u=await auth.json(),now=Math.floor(Date.now()/1000);
   if(u.active!==true||u.issuer!==env.EPSCIE_ADMIN_ISSUER||u.audience!=='one2onelove-campaign-production'||!['owner','admin'].includes(u.role)||!validRef(u.subject)||!validRef(u.deviceRef)||!validRef(u.sessionRef)||u.deviceApproved!==true||u.mfaVerified!==true||!Number.isSafeInteger(u.expiresAt)||u.expiresAt<=now||!Array.isArray(u.scopes)||!u.scopes.includes(route.scope))return reply({ok:false,error:'Administrator access denied'},403);
   if(route.action==='publication_pause'&&(u.role!=='owner'||!Number.isSafeInteger(u.stepUpAt)||u.stepUpAt>now||now-u.stepUpAt>300))return reply({ok:false,error:'Fresh owner authentication required'},403);
   db=makeClient(env.ADMIN_DB.connectionString);await db.connect();
   const result=route.action==='billing_report_read'?await db.query('SELECT public.bonus_campaign_live_billing_report($1,$2,$3,$4) AS result',[u.subject,u.deviceRef,u.sessionRef,crypto.randomUUID()]):await db.query('SELECT public.bonus_campaign_admin_operation($1,$2,$3,$4,$5) AS result',[u.subject,u.deviceRef,u.sessionRef,crypto.randomUUID(),route.action]);
   const value=result.rows[0]?.result;
   if(value==null||(route.field==='schedule'&&(!Array.isArray(value)||value.length!==52))||(route.field==='publication'&&value.paused!==true)||(route.field==='readiness'&&(!Number.isInteger(value.planned_flyers)||value.planned_flyers!==156)))throw Error('Operation not verified');
   if(route.field==='billingReport'&&(value.environment!=='production'||value.excludedFromLive!==false||value.monthlyPriceCents!==599||value.currency!=='USD'||['activeMemberships','pendingMemberships','suspendedMemberships','canceledMemberships','riskHolds','estimatedMrrCents','cancelAtPeriodEnd','paidCents','refundCents','disputeCents','webhookFailureCount','recordedEvents','invoicePaidEvents','invoiceFailedEvents','refundEvents','disputeEvents','fraudWarningEvents','heldEvents','ignoredEvents'].some(k=>!Number.isSafeInteger(value[k])||value[k]<0)||value.estimatedMrrCents>599*value.activeMemberships||value.webhookFailureTrackingAvailable!==true))throw Error('Invalid live report');
   return reply({ok:true,[route.field]:value});
  }catch{return reply({ok:false,error:'Administrative operation unavailable'},503);}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
export default {fetch:createCampaignAdminHandler()};
