-- Proposed allowances, not owner-approved limits. Shared member-level quota, calendar-month America/Chicago. No provider calls or live route enforcement.
BEGIN;
CREATE TABLE public.bonus_campaign_ai_quota_policy (
 plan_code text PRIMARY KEY REFERENCES public.bonus_campaign_membership_plans(code),
 monthly_responses integer NOT NULL CHECK(monthly_responses BETWEEN 0 AND 10000),
 owner_approved boolean NOT NULL DEFAULT false CHECK(owner_approved=false),
 enforcement_enabled boolean NOT NULL DEFAULT false CHECK(enforcement_enabled=false),
 CHECK((plan_code='free' AND monthly_responses=10) OR (plan_code='premium' AND monthly_responses=100))
);

INSERT INTO public.bonus_campaign_ai_quota_policy(plan_code,monthly_responses) VALUES('free',10),('premium',100);

CREATE TABLE public.bonus_campaign_ai_response_usage (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES public.bonus_campaign_member_entitlements(id),
 request_id uuid NOT NULL,assistant text NOT NULL CHECK(assistant IN ('amora','bianca')),
 period_start date NOT NULL CHECK(extract(day FROM period_start)=1),
 state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','completed','failed','unknown')),
 reserved_at timestamptz NOT NULL DEFAULT now(),settled_at timestamptz,
 UNIQUE(member_id,request_id),
 CHECK((state='reserved' AND settled_at IS NULL) OR (state<>'reserved' AND settled_at IS NOT NULL AND settled_at>=reserved_at))
);

CREATE INDEX bonus_campaign_ai_usage_period_idx ON public.bonus_campaign_ai_response_usage(member_id,period_start,state);

CREATE VIEW public.bonus_campaign_ai_monthly_usage AS SELECT member_id,period_start,count(*) FILTER(WHERE state IN ('reserved','completed','unknown'))::integer AS used_or_reserved,count(*) FILTER(WHERE state='completed')::integer AS completed,count(*) FILTER(WHERE assistant='amora' AND state IN ('reserved','completed','unknown'))::integer AS amora,count(*) FILTER(WHERE assistant='bianca' AND state IN ('reserved','completed','unknown'))::integer AS bianca FROM public.bonus_campaign_ai_response_usage GROUP BY member_id,period_start;

CREATE FUNCTION public.bonus_campaign_reserve_ai_response(p_subject text,p_assistant text,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE m public.bonus_campaign_member_entitlements%ROWTYPE; lim integer; period date:=(date_trunc('month',now() AT TIME ZONE 'America/Chicago'))::date; used integer; existing public.bonus_campaign_ai_response_usage%ROWTYPE;
BEGIN
 IF p_subject IS NULL OR p_assistant IS NULL OR p_assistant NOT IN ('amora','bianca') OR p_request IS NULL THEN RETURN jsonb_build_object('allowed',false,'reason','invalid'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_membership_access_controls WHERE singleton AND identity_enabled AND ai_entitlements_enabled AND (p_assistant='amora' OR cross_platform_enabled)) THEN RETURN jsonb_build_object('allowed',false,'reason','disabled'); END IF;
 SELECT * INTO m FROM public.bonus_campaign_member_entitlements WHERE central_subject=p_subject AND status='active' FOR UPDATE;
 IF NOT FOUND OR (m.plan_code='premium' AND NOT EXISTS(SELECT 1 FROM public.bonus_campaign_membership_access_controls WHERE singleton AND billing_enabled)) THEN RETURN jsonb_build_object('allowed',false,'reason','membership'); END IF;
 SELECT monthly_responses INTO lim FROM public.bonus_campaign_ai_quota_policy WHERE plan_code=m.plan_code AND owner_approved AND enforcement_enabled;
 IF NOT FOUND THEN RETURN jsonb_build_object('allowed',false,'reason','policy_disabled'); END IF;
 SELECT * INTO existing FROM public.bonus_campaign_ai_response_usage WHERE member_id=m.id AND request_id=p_request;
 IF FOUND THEN RETURN jsonb_build_object('allowed',false,'reason','duplicate','state',existing.state); END IF;
 SELECT count(*)::integer INTO used FROM public.bonus_campaign_ai_response_usage WHERE member_id=m.id AND period_start=period AND state IN ('reserved','completed','unknown');
 IF used>=lim THEN RETURN jsonb_build_object('allowed',false,'reason','quota_reached','remaining',0); END IF;
 INSERT INTO public.bonus_campaign_ai_response_usage(member_id,request_id,assistant,period_start) VALUES(m.id,p_request,p_assistant,period);
 RETURN jsonb_build_object('allowed',true,'remaining',lim-used-1,'periodStart',period);
END $$;

CREATE FUNCTION public.bonus_campaign_settle_ai_response(p_subject text,p_assistant text,p_request uuid,p_state text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE member uuid;
BEGIN
 IF p_subject IS NULL OR p_assistant IS NULL OR p_assistant NOT IN ('amora','bianca') OR p_request IS NULL OR p_state IS NULL OR p_state NOT IN ('completed','failed','unknown') THEN RETURN false; END IF;
 SELECT id INTO member FROM public.bonus_campaign_member_entitlements WHERE central_subject=p_subject FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE public.bonus_campaign_ai_response_usage SET state=p_state,settled_at=now() WHERE member_id=member AND request_id=p_request AND assistant=p_assistant AND state='reserved';
 RETURN FOUND;
END $$;

REVOKE ALL ON public.bonus_campaign_ai_quota_policy,public.bonus_campaign_ai_response_usage,public.bonus_campaign_ai_monthly_usage FROM PUBLIC;

REVOKE ALL ON FUNCTION public.bonus_campaign_reserve_ai_response(text,text,uuid),public.bonus_campaign_settle_ai_response(text,text,uuid,text) FROM PUBLIC;

CREATE ROLE bonus_campaign_ai_meter NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_ai_meter;

GRANT USAGE ON SCHEMA public TO bonus_campaign_ai_meter;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_reserve_ai_response(text,text,uuid),public.bonus_campaign_settle_ai_response(text,text,uuid,text) TO bonus_campaign_ai_meter;
COMMIT;
