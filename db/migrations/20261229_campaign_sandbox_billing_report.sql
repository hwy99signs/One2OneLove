-- Sandbox reporting only. No customer identifiers or financial mutations.
BEGIN;
CREATE TABLE public.bonus_campaign_billing_report_audit (
 request_id uuid PRIMARY KEY,
 actor_subject text NOT NULL CHECK(length(trim(actor_subject)) BETWEEN 1 AND 255),
 device_ref text NOT NULL CHECK(length(trim(device_ref)) BETWEEN 1 AND 255),
 session_ref text NOT NULL CHECK(length(trim(session_ref)) BETWEEN 1 AND 255),
 occurred_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.bonus_campaign_billing_report_audit FROM PUBLIC;
CREATE FUNCTION public.bonus_campaign_sandbox_billing_report(p_actor text,p_device text,p_session text,p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF p_actor IS NULL OR length(trim(p_actor)) NOT BETWEEN 1 AND 255 OR p_device IS NULL OR length(trim(p_device)) NOT BETWEEN 1 AND 255 OR p_session IS NULL OR length(trim(p_session)) NOT BETWEEN 1 AND 255 OR p_request IS NULL THEN RETURN NULL; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND owner_approved AND NOT live_payment_enabled) THEN RETURN NULL; END IF;
 INSERT INTO public.bonus_campaign_billing_report_audit(request_id,actor_subject,device_ref,session_ref) VALUES(p_request,p_actor,p_device,p_session) ON CONFLICT(request_id) DO NOTHING;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT jsonb_build_object('environment','sandbox','excludedFromLive',true,'currency','USD','monthlyPriceCents',599,
 'activeMemberships',count(*) FILTER(WHERE state='active' AND NOT risk_hold AND paid_until>now()),
 'pendingMemberships',count(*) FILTER(WHERE state='pending'),
 'suspendedMemberships',count(*) FILTER(WHERE state='suspended'),
 'canceledMemberships',count(*) FILTER(WHERE state='canceled'),
 'riskHolds',count(*) FILTER(WHERE risk_hold),
 'estimatedMrrCents',599*count(*) FILTER(WHERE state='active' AND NOT risk_hold AND paid_until>now()))
 INTO result FROM public.bonus_campaign_sandbox_memberships;
 RETURN result || (SELECT jsonb_build_object('recordedEvents',count(*),
 'invoicePaidEvents',count(*) FILTER(WHERE event_type='invoice.paid' AND outcome='applied'),
 'invoiceFailedEvents',count(*) FILTER(WHERE event_type='invoice.payment_failed'),
 'refundEvents',count(*) FILTER(WHERE event_type='charge.refunded'),
 'disputeEvents',count(*) FILTER(WHERE event_type='charge.dispute.created'),
 'fraudWarningEvents',count(*) FILTER(WHERE event_type='radar.early_fraud_warning.created'),
 'heldEvents',count(*) FILTER(WHERE outcome='held'),
 'ignoredEvents',count(*) FILTER(WHERE outcome='ignored'),
 'webhookFailureCount',NULL,'webhookFailureTrackingAvailable',false)
 FROM public.bonus_campaign_sandbox_events WHERE NOT livemode);
END $$;
REVOKE ALL ON FUNCTION public.bonus_campaign_sandbox_billing_report(text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bonus_campaign_sandbox_billing_report(text,text,text,uuid) TO bonus_campaign_admin_gateway;
COMMIT;
