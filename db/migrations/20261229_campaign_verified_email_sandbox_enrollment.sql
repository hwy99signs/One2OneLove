-- Isolated campaign prelaunch only. Explicit newsletter consent plus verified EVG email.
-- Does not send email, grant administrative privileges, or reactivate unsubscribed addresses.
BEGIN;
CREATE OR REPLACE FUNCTION public.bonus_campaign_sandbox_enroll_with_consent(p_subject uuid,p_email text,p_first_name text,p_language text,p_consent_version text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE s public.bonus_campaign_subscribers%ROWTYPE; result jsonb;
BEGIN
 IF p_subject IS NULL OR p_email IS NULL OR p_first_name IS NULL OR p_language NOT IN ('en','es') OR p_consent_version IS DISTINCT FROM '2027-weekly-v1'
 OR length(btrim(p_email)) NOT BETWEEN 3 AND 254 OR btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
 OR length(btrim(p_first_name)) NOT BETWEEN 1 AND 80
 OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_sandbox_runtime_controls WHERE singleton AND identity_enabled AND NOT live_payments_enabled)
 OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_controls WHERE singleton AND NOT outbound_enabled AND NOT public_release_enabled AND NOT subscriber_access_enabled)
 OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND owner_approved AND NOT live_payment_enabled)
 THEN RETURN NULL; END IF;
 INSERT INTO public.bonus_campaign_subscribers(email,first_name,language,status,consent_version,consent_at,confirmed_at)
 VALUES(lower(btrim(p_email)),btrim(p_first_name),p_language,'confirmed',p_consent_version,now(),now()) ON CONFLICT(email) DO NOTHING;
 SELECT * INTO s FROM public.bonus_campaign_subscribers WHERE email=lower(btrim(p_email)) FOR UPDATE;
 IF NOT FOUND OR s.status='unsubscribed' THEN RETURN NULL; END IF;
 IF s.status='pending' THEN
 UPDATE public.bonus_campaign_subscribers SET status='confirmed',consent_version=p_consent_version,consent_at=now(),confirmed_at=now(),confirmation_token_hash=NULL,confirmation_expires_at=NULL WHERE id=s.id;
 END IF;
 result:=public.bonus_campaign_sandbox_enroll(p_subject,p_email);
 IF result IS NULL OR result->>'available' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Sandbox enrollment rejected' USING ERRCODE='28000'; END IF;
 RETURN result;
END $fn$;
REVOKE ALL ON FUNCTION public.bonus_campaign_sandbox_enroll_with_consent(uuid,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bonus_campaign_sandbox_enroll_with_consent(uuid,text,text,text,text) TO bonus_campaign_member_lookup;
COMMIT;
