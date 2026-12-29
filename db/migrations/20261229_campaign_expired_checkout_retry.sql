-- Retry only a server-verified expired checkout reservation; sandbox ledger only.
BEGIN;
CREATE OR REPLACE FUNCTION public.bonus_campaign_sandbox_member(p_subject text,p_action text,p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE mid uuid; row public.bonus_campaign_sandbox_memberships%ROWTYPE;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_action NOT IN ('status','reserve','attach','retry_expired') OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND owner_approved AND NOT live_payment_enabled) THEN RETURN NULL; END IF;
 SELECT m.id INTO mid FROM public.bonus_campaign_member_entitlements m JOIN public.bonus_campaign_member_subscribers l ON l.member_id=m.id AND l.revoked_at IS NULL AND l.verified_at<=now() JOIN public.bonus_campaign_subscribers s ON s.id=l.subscriber_id AND s.status='confirmed' WHERE m.central_subject=p_subject;
 IF mid IS NULL THEN RETURN NULL; END IF;
 IF p_action='reserve' THEN
  INSERT INTO public.bonus_campaign_sandbox_memberships(member_id,attempt_id) VALUES(mid,(p_payload->>'attemptId')::uuid) ON CONFLICT(member_id) DO NOTHING;
 ELSIF p_action='retry_expired' THEN
  IF p_payload->>'expiredSessionId' IS NULL OR p_payload->>'expiredSessionId' !~ '^cs_test_[A-Za-z0-9_]+
  UPDATE public.bonus_campaign_sandbox_memberships SET checkout_session_id=p_payload->>'sessionId',updated_at=now() WHERE member_id=mid AND attempt_id=(p_payload->>'attemptId')::uuid AND (checkout_session_id IS NULL OR checkout_session_id=p_payload->>'sessionId') AND state='pending';
  IF NOT FOUND THEN RETURN NULL; END IF;
 END IF;
 SELECT * INTO row FROM public.bonus_campaign_sandbox_memberships WHERE member_id=mid;
 IF row.member_id IS NULL THEN RETURN jsonb_build_object('state','none','sandboxPremier',false); END IF;
 RETURN jsonb_build_object('state',row.state,'attemptId',row.attempt_id,'sessionId',row.checkout_session_id,'customerId',row.customer_id,'subscriptionId',row.subscription_id,'sandboxPremier',row.state='active' AND NOT row.risk_hold AND row.paid_until>now(),'paidUntil',row.paid_until);
END $$; OR p_payload->>'attemptId' IS NULL THEN RETURN NULL; END IF;
  UPDATE public.bonus_campaign_sandbox_memberships SET attempt_id=(p_payload->>'attemptId')::uuid,checkout_session_id=NULL,updated_at=now()
   WHERE member_id=mid AND state='pending' AND NOT risk_hold AND customer_id IS NULL AND subscription_id IS NULL AND paid_until IS NULL AND checkout_session_id=p_payload->>'expiredSessionId';
  IF NOT FOUND THEN RETURN NULL; END IF;
 ELSIF p_action='attach' THEN
  UPDATE public.bonus_campaign_sandbox_memberships SET checkout_session_id=p_payload->>'sessionId',updated_at=now() WHERE member_id=mid AND attempt_id=(p_payload->>'attemptId')::uuid AND (checkout_session_id IS NULL OR checkout_session_id=p_payload->>'sessionId') AND state='pending';
  IF NOT FOUND THEN RETURN NULL; END IF;
 END IF;
 SELECT * INTO row FROM public.bonus_campaign_sandbox_memberships WHERE member_id=mid;
 IF row.member_id IS NULL THEN RETURN jsonb_build_object('state','none','sandboxPremier',false); END IF;
 RETURN jsonb_build_object('state',row.state,'attemptId',row.attempt_id,'sessionId',row.checkout_session_id,'customerId',row.customer_id,'subscriptionId',row.subscription_id,'sandboxPremier',row.state='active' AND NOT row.risk_hold AND row.paid_until>now(),'paidUntil',row.paid_until);
END $$;
REVOKE ALL ON FUNCTION public.bonus_campaign_sandbox_member(text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bonus_campaign_sandbox_member(text,text,jsonb) TO bonus_campaign_billing_gateway;
COMMIT;
