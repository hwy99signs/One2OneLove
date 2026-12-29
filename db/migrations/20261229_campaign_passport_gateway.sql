-- Prelaunch additive passport gateway; no activation, credential, identity-link creation, or participant grant.
BEGIN;
CREATE TABLE IF NOT EXISTS public.bonus_campaign_member_subscribers (member_id uuid PRIMARY KEY REFERENCES public.bonus_campaign_member_entitlements(id),subscriber_id uuid NOT NULL UNIQUE REFERENCES public.bonus_campaign_subscribers(id),verified_at timestamptz NOT NULL,revoked_at timestamptz,CHECK(revoked_at IS NULL OR revoked_at>=verified_at));
REVOKE ALL ON public.bonus_campaign_member_subscribers FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.bonus_campaign_passport_operation(p_subject text,p_track text,p_action text,p_week integer,p_experienced_on date,p_notes text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE sid uuid; pid uuid; archived timestamptz; released_at timestamptz; records jsonb; weeks jsonb;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR p_track NOT IN ('couples','solo') OR p_action NOT IN ('status','record') THEN RETURN NULL; END IF;
 SELECT s.id INTO sid FROM public.bonus_campaign_member_entitlements m JOIN public.bonus_campaign_member_subscribers l ON l.member_id=m.id AND l.revoked_at IS NULL AND l.verified_at<=now() JOIN public.bonus_campaign_subscribers s ON s.id=l.subscriber_id AND s.status='confirmed' JOIN public.bonus_campaign_controls c ON c.singleton AND c.subscriber_access_enabled WHERE m.central_subject=p_subject AND m.status='active' AND EXISTS(SELECT 1 FROM public.bonus_campaign_active_entitlements e WHERE e.central_subject=m.central_subject AND e.feature_code='basic_passport');
 IF sid IS NULL THEN RETURN NULL; END IF;
 IF p_action='record' THEN
  IF p_week IS NULL OR p_week NOT BETWEEN 1 AND 52 OR p_notes IS NULL OR length(trim(p_notes)) NOT BETWEEN 1 AND 4000 OR p_experienced_on IS NULL OR p_experienced_on NOT BETWEEN DATE '2027-01-04' AND DATE '2028-01-02' OR p_experienced_on>(now() AT TIME ZONE 'America/Chicago')::date THEN RETURN NULL; END IF;
  SELECT d.published_at INTO released_at FROM public.bonus_campaign_paired_public d WHERE d.week=p_week AND d.published_at<=now();
  IF released_at IS NULL OR p_experienced_on<(released_at AT TIME ZONE 'America/Chicago')::date THEN RETURN NULL; END IF;
 END IF;
 IF p_track='couples' THEN
  IF p_action='record' THEN INSERT INTO public.bonus_campaign_passports(subscriber_id) VALUES(sid) ON CONFLICT(subscriber_id) DO NOTHING; END IF;
  SELECT p.id,p.archived_at INTO pid,archived FROM public.bonus_campaign_passports p WHERE p.subscriber_id=sid;
  IF archived IS NOT NULL THEN RETURN NULL; END IF;
  IF p_action='record' THEN
   IF pid IS NULL THEN RETURN NULL; END IF;
   INSERT INTO public.bonus_campaign_experiences AS e(passport_id,week,experienced_on,notes) VALUES(pid,p_week,p_experienced_on,trim(p_notes)) ON CONFLICT(passport_id,week) DO UPDATE SET experienced_on=excluded.experienced_on,notes=excluded.notes WHERE e.archived_at IS NULL;
   IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('week',e.week,'experiencedOn',e.experienced_on,'notes',e.notes) ORDER BY e.week),'[]'::jsonb) INTO records FROM public.bonus_campaign_experiences e WHERE e.passport_id=pid AND e.archived_at IS NULL;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('week',d.week,'title',d.title) ORDER BY d.week),'[]'::jsonb) INTO weeks FROM public.bonus_campaign_paired_public d WHERE d.published_at<=now();
 ELSE
  IF p_action='record' THEN INSERT INTO public.bonus_campaign_solo_passports(subscriber_id) VALUES(sid) ON CONFLICT(subscriber_id) DO NOTHING; END IF;
  SELECT p.id,p.archived_at INTO pid,archived FROM public.bonus_campaign_solo_passports p WHERE p.subscriber_id=sid;
  IF archived IS NOT NULL THEN RETURN NULL; END IF;
  IF p_action='record' THEN
   IF pid IS NULL THEN RETURN NULL; END IF;
   INSERT INTO public.bonus_campaign_solo_experiences AS e(passport_id,week,experienced_on,notes) VALUES(pid,p_week,p_experienced_on,trim(p_notes)) ON CONFLICT(passport_id,week) DO UPDATE SET experienced_on=excluded.experienced_on,notes=excluded.notes WHERE e.archived_at IS NULL;
   IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('week',e.week,'experiencedOn',e.experienced_on,'notes',e.notes) ORDER BY e.week),'[]'::jsonb) INTO records FROM public.bonus_campaign_solo_experiences e WHERE e.passport_id=pid AND e.archived_at IS NULL;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('week',d.week,'title',d.solo_title) ORDER BY d.week),'[]'::jsonb) INTO weeks FROM public.bonus_campaign_paired_public d WHERE d.published_at<=now();
 END IF;
 RETURN jsonb_build_object('completedWeeks',jsonb_array_length(records),'entries',records,'availableWeeks',weeks);
END $$;
REVOKE ALL ON FUNCTION public.bonus_campaign_passport_operation(text,text,text,integer,date,text) FROM PUBLIC;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='bonus_campaign_passport_gateway') THEN CREATE ROLE bonus_campaign_passport_gateway NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS; END IF; END $$;
GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_passport_gateway;
GRANT USAGE ON SCHEMA public TO bonus_campaign_passport_gateway;
GRANT EXECUTE ON FUNCTION public.bonus_campaign_passport_operation(text,text,text,integer,date,text) TO bonus_campaign_passport_gateway;
COMMIT;
