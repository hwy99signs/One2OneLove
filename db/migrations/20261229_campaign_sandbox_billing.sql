-- Owner-approved 2026-12-29. Sandbox-only membership ledger; never grants live entitlements.
BEGIN;
CREATE TABLE public.bonus_campaign_premier_authorization (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),owner_approved boolean NOT NULL DEFAULT true CHECK(owner_approved),approved_on date NOT NULL DEFAULT DATE '2026-12-29',scope text NOT NULL DEFAULT 'campaign_premier_prelaunch' CHECK(scope='campaign_premier_prelaunch'),live_payment_enabled boolean NOT NULL DEFAULT false CHECK(live_payment_enabled=false));
INSERT INTO public.bonus_campaign_premier_authorization(singleton) VALUES(true);
CREATE TABLE public.bonus_campaign_sandbox_memberships (member_id uuid PRIMARY KEY REFERENCES public.bonus_campaign_member_entitlements(id),attempt_id uuid NOT NULL UNIQUE,checkout_session_id text UNIQUE CHECK(checkout_session_id IS NULL OR checkout_session_id ~ '^cs_test_[A-Za-z0-9_]+$'),customer_id text UNIQUE CHECK(customer_id IS NULL OR customer_id ~ '^cus_[A-Za-z0-9]+$'),subscription_id text UNIQUE CHECK(subscription_id IS NULL OR subscription_id ~ '^sub_[A-Za-z0-9]+$'),state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','active','suspended','canceled')),risk_hold boolean NOT NULL DEFAULT false,paid_until timestamptz,last_event_created bigint NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now(),CHECK(state<>'active' OR (subscription_id IS NOT NULL AND customer_id IS NOT NULL AND paid_until IS NOT NULL)));
CREATE TABLE public.bonus_campaign_sandbox_events (event_id text PRIMARY KEY CHECK(event_id ~ '^evt_[A-Za-z0-9]+$'),event_type text NOT NULL,member_id uuid REFERENCES public.bonus_campaign_member_entitlements(id),event_created bigint NOT NULL CHECK(event_created>0),outcome text NOT NULL CHECK(outcome IN ('applied','ignored','held')),livemode boolean NOT NULL DEFAULT false CHECK(livemode=false),recorded_at timestamptz NOT NULL DEFAULT now());
CREATE OR REPLACE FUNCTION public.bonus_campaign_sandbox_member(p_subject text,p_action text,p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE mid uuid; row public.bonus_campaign_sandbox_memberships%ROWTYPE;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_action NOT IN ('status','reserve','attach') OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND owner_approved AND NOT live_payment_enabled) THEN RETURN NULL; END IF;
 SELECT m.id INTO mid FROM public.bonus_campaign_member_entitlements m JOIN public.bonus_campaign_member_subscribers l ON l.member_id=m.id AND l.revoked_at IS NULL AND l.verified_at<=now() JOIN public.bonus_campaign_subscribers s ON s.id=l.subscriber_id AND s.status='confirmed' WHERE m.central_subject=p_subject;
 IF mid IS NULL THEN RETURN NULL; END IF;
 IF p_action='reserve' THEN
  INSERT INTO public.bonus_campaign_sandbox_memberships(member_id,attempt_id) VALUES(mid,(p_payload->>'attemptId')::uuid) ON CONFLICT(member_id) DO NOTHING;
 ELSIF p_action='attach' THEN
  UPDATE public.bonus_campaign_sandbox_memberships SET checkout_session_id=p_payload->>'sessionId',updated_at=now() WHERE member_id=mid AND attempt_id=(p_payload->>'attemptId')::uuid AND (checkout_session_id IS NULL OR checkout_session_id=p_payload->>'sessionId') AND state='pending';
  IF NOT FOUND THEN RETURN NULL; END IF;
 END IF;
 SELECT * INTO row FROM public.bonus_campaign_sandbox_memberships WHERE member_id=mid;
 IF row.member_id IS NULL THEN RETURN jsonb_build_object('state','none','sandboxPremier',false); END IF;
 RETURN jsonb_build_object('state',row.state,'attemptId',row.attempt_id,'sessionId',row.checkout_session_id,'customerId',row.customer_id,'subscriptionId',row.subscription_id,'sandboxPremier',row.state='active' AND NOT row.risk_hold AND row.paid_until>now(),'paidUntil',row.paid_until);
END $$;
CREATE OR REPLACE FUNCTION public.bonus_campaign_sandbox_apply_event(p_event_id text,p_type text,p_created bigint,p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE row public.bonus_campaign_sandbox_memberships%ROWTYPE; mid uuid; next_state text; hold boolean; expiry timestamptz; outc text;
BEGIN
 IF p_event_id IS NULL OR p_event_id !~ '^evt_[A-Za-z0-9]+$' OR p_created IS NULL OR p_created<=0 OR p_created>extract(epoch from now())::bigint+300 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_payload->>'livemode' IS DISTINCT FROM 'false' OR p_type NOT IN ('checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed','charge.refunded','charge.dispute.created','radar.early_fraud_warning.created') THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM public.bonus_campaign_sandbox_events WHERE event_id=p_event_id) THEN RETURN jsonb_build_object('outcome','duplicate'); END IF;
 IF p_payload->>'sessionId' IS NOT NULL THEN
  SELECT * INTO row FROM public.bonus_campaign_sandbox_memberships WHERE checkout_session_id=p_payload->>'sessionId' FOR UPDATE;
 ELSIF p_payload->>'subscriptionId' IS NOT NULL THEN
  SELECT * INTO row FROM public.bonus_campaign_sandbox_memberships WHERE subscription_id=p_payload->>'subscriptionId' FOR UPDATE;
 ELSIF p_payload->>'customerId' IS NOT NULL AND p_type IN ('charge.refunded','charge.dispute.created','radar.early_fraud_warning.created') THEN
  SELECT * INTO row FROM public.bonus_campaign_sandbox_memberships WHERE customer_id=p_payload->>'customerId' FOR UPDATE;
 END IF;
 IF row.member_id IS NULL THEN RETURN jsonb_build_object('outcome','unmapped'); END IF;
 mid=row.member_id;
 IF EXISTS(SELECT 1 FROM public.bonus_campaign_sandbox_events WHERE event_id=p_event_id) THEN RETURN jsonb_build_object('outcome','duplicate'); END IF;
 IF (row.customer_id IS NOT NULL AND row.customer_id IS DISTINCT FROM p_payload->>'customerId') OR (row.subscription_id IS NOT NULL AND p_payload->>'subscriptionId' IS NOT NULL AND row.subscription_id IS DISTINCT FROM p_payload->>'subscriptionId') THEN RETURN NULL; END IF;
 IF p_type IN ('charge.refunded','charge.dispute.created','radar.early_fraud_warning.created') THEN
  UPDATE public.bonus_campaign_sandbox_memberships SET state='suspended',risk_hold=true,updated_at=now(),last_event_created=greatest(last_event_created,p_created) WHERE member_id=mid;
  outc='held';
 ELSIF p_created<row.last_event_created THEN outc='ignored';
 ELSE
  IF p_payload->>'customerId' IS NULL OR p_payload->>'subscriptionId' IS NULL OR p_payload->>'state' IS NULL OR p_payload->>'state' NOT IN ('active','suspended','canceled') THEN RETURN NULL; END IF;
  next_state=p_payload->>'state';hold=row.risk_hold;
  expiry=CASE WHEN p_payload->>'paidUntil' IS NOT NULL THEN to_timestamp((p_payload->>'paidUntil')::bigint) ELSE NULL END;
  IF hold AND next_state='active' THEN next_state='suspended'; END IF;
  IF next_state='active' AND (expiry IS NULL OR expiry<=now()) THEN next_state='suspended'; END IF;
  UPDATE public.bonus_campaign_sandbox_memberships SET customer_id=p_payload->>'customerId',subscription_id=p_payload->>'subscriptionId',state=next_state,paid_until=expiry,last_event_created=p_created,updated_at=now() WHERE member_id=mid;
  outc=CASE WHEN hold THEN 'held' ELSE 'applied' END;
 END IF;
 INSERT INTO public.bonus_campaign_sandbox_events(event_id,event_type,member_id,event_created,outcome) VALUES(p_event_id,p_type,mid,p_created,outc);
 RETURN jsonb_build_object('outcome',outc);
END $$;
REVOKE ALL ON public.bonus_campaign_premier_authorization,public.bonus_campaign_sandbox_memberships,public.bonus_campaign_sandbox_events FROM PUBLIC;
REVOKE ALL ON FUNCTION public.bonus_campaign_sandbox_member(text,text,jsonb),public.bonus_campaign_sandbox_apply_event(text,text,bigint,jsonb) FROM PUBLIC;
CREATE ROLE bonus_campaign_billing_gateway NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_billing_gateway;
GRANT USAGE ON SCHEMA public TO bonus_campaign_billing_gateway;
GRANT EXECUTE ON FUNCTION public.bonus_campaign_sandbox_member(text,text,jsonb),public.bonus_campaign_sandbox_apply_event(text,text,bigint,jsonb) TO bonus_campaign_billing_gateway;
COMMIT;
