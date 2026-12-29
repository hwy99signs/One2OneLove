-- Private, least-privilege admin operations. The caller must independently verify EPSCIE identity, device, MFA and scope. No login role or resume operation is provided.
BEGIN;
CREATE TABLE public.bonus_campaign_admin_activity (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_subject text NOT NULL CHECK(length(trim(actor_subject)) BETWEEN 1 AND 255),
 device_ref text NOT NULL CHECK(length(trim(device_ref)) BETWEEN 1 AND 255),
 session_ref text NOT NULL CHECK(length(trim(session_ref)) BETWEEN 1 AND 255),
 request_id uuid NOT NULL UNIQUE,
 action text NOT NULL CHECK(action IN ('schedule_read','readiness_read','publication_pause')),
 before_state jsonb,after_state jsonb,
 occurred_at timestamptz NOT NULL DEFAULT now(),
 CHECK((action='publication_pause' AND before_state IS NOT NULL AND after_state IS NOT NULL) OR (action<>'publication_pause' AND before_state IS NULL AND after_state IS NULL))
);

CREATE FUNCTION public.bonus_campaign_admin_operation(p_actor text,p_device text,p_session text,p_request uuid,p_action text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE old_pause boolean; result jsonb;
BEGIN
 IF p_actor IS NULL OR length(trim(p_actor)) NOT BETWEEN 1 AND 255 OR p_device IS NULL OR length(trim(p_device)) NOT BETWEEN 1 AND 255 OR p_session IS NULL OR length(trim(p_session)) NOT BETWEEN 1 AND 255 OR p_request IS NULL OR p_action IS NULL OR p_action NOT IN ('schedule_read','readiness_read','publication_pause') THEN RETURN NULL; END IF;
 IF p_action='publication_pause' THEN
  SELECT paused INTO old_pause FROM public.bonus_campaign_publication_pause WHERE singleton FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.bonus_campaign_admin_activity(actor_subject,device_ref,session_ref,request_id,action,before_state,after_state) VALUES(p_actor,p_device,p_session,p_request,p_action,jsonb_build_object('paused',old_pause),jsonb_build_object('paused',true)) ON CONFLICT(request_id) DO NOTHING;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.bonus_campaign_publication_pause SET paused=true,reason='Authorized emergency publication pause',changed_at=now() WHERE singleton;
  RETURN jsonb_build_object('paused',true);
 END IF;
 INSERT INTO public.bonus_campaign_admin_activity(actor_subject,device_ref,session_ref,request_id,action) VALUES(p_actor,p_device,p_session,p_request,p_action) ON CONFLICT(request_id) DO NOTHING;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF p_action='readiness_read' THEN SELECT to_jsonb(r) INTO result FROM public.bonus_campaign_publication_readiness r; RETURN result; END IF;
 SELECT COALESCE(jsonb_agg(to_jsonb(s) ORDER BY s.week),'[]'::jsonb) INTO result FROM public.bonus_dates_2027_admin_schedule s;
 RETURN result;
END $$;

REVOKE ALL ON public.bonus_campaign_admin_activity FROM PUBLIC;

REVOKE ALL ON FUNCTION public.bonus_campaign_admin_operation(text,text,text,uuid,text) FROM PUBLIC;

CREATE ROLE bonus_campaign_admin_gateway NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_admin_gateway;

GRANT USAGE ON SCHEMA public TO bonus_campaign_admin_gateway;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_admin_operation(text,text,text,uuid,text) TO bonus_campaign_admin_gateway;
COMMIT;
