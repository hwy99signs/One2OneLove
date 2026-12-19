import { apiRequest } from './apiClient';
import { guestHeaders } from './guestIdentity';

// Amora runs on the browser guest identity since her 2026-12-19
// re-activation, so consent calls carry the guest headers alongside
// any session cookie.
export async function getCoachingConsent(){
  return apiRequest('/api/consents/coaching',{ headers:{ ...guestHeaders() } });
}

export async function acceptCoachingConsent({version,source='coaching_gate'}){
  return apiRequest('/api/consents/coaching',{
    method:'PUT',
    headers:{ ...guestHeaders() },
    body:{accepted:true,version,source},
  });
}
