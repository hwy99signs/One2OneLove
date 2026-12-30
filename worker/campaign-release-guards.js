// Separate release switches: absence never means authorization.
export function campaignOutboundAllowed(env) {
 return env?.O2OL_DEPLOYMENT_ENV==='production' && env.O2OL_PRELAUNCH_NO_OUTBOUND!=='true' && env.O2OL_CAMPAIGN_OUTBOUND_ENABLED==='true';
}
export function campaignPublicationAllowed(env) {
 return campaignOutboundAllowed(env) && env.O2OL_CAMPAIGN_PUBLICATION_ENABLED==='true';
}
export function canAdvanceEmailedBonus(env,run,totals) {
 const total=Number(totals?.total),sent=Number(totals?.sent),verified=Number(totals?.verified_sent);
 return campaignOutboundAllowed(env) && run?.mode==='sent' && run.title_mismatch===false &&
 Number.isSafeInteger(total) && total>0 && sent===total && verified===total &&
 Number(totals?.stubbed)===0 && Number(totals?.failed)===0;
}
