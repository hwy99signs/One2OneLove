-- Isolated campaign prelaunch. No public or subscriber grants; uploads remain disabled.
BEGIN;
CREATE TABLE IF NOT EXISTS public.bonus_campaign_passports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 subscriber_id uuid NOT NULL UNIQUE REFERENCES public.bonus_campaign_subscribers(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.bonus_campaign_experiences (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 passport_id uuid NOT NULL REFERENCES public.bonus_campaign_passports(id),
 week smallint NOT NULL REFERENCES public.bonus_dates_2027(week),
 experienced_on date NOT NULL CHECK(experienced_on BETWEEN DATE '2027-01-04' AND DATE '2028-01-02'),
 notes text NOT NULL CHECK(length(btrim(notes)) BETWEEN 1 AND 4000),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 archived_at timestamptz,
 UNIQUE(passport_id,week)
);

CREATE TABLE IF NOT EXISTS public.bonus_campaign_photo_submissions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 experience_id uuid NOT NULL REFERENCES public.bonus_campaign_experiences(id),
 object_key text NOT NULL UNIQUE CHECK(object_key LIKE 'bonus-campaign-prelaunch/%'),
 media_type text NOT NULL CHECK(media_type IN ('image/jpeg','image/png','image/webp')),
 bytes integer NOT NULL CHECK(bytes BETWEEN 1 AND 10485760),
 public_feature_consent boolean NOT NULL DEFAULT false,
 consent_at timestamptz,
 moderation_status text NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('pending','approved','rejected','withdrawn')),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(NOT public_feature_consent OR consent_at IS NOT NULL),
 CHECK(moderation_status<>'approved' OR public_feature_consent)
);

CREATE OR REPLACE VIEW public.bonus_campaign_passport_progress AS
 SELECT p.id AS passport_id,count(e.id)::integer AS completed_weeks,
 CASE WHEN count(e.id)>=52 THEN '2027 Challenge Champions'
 WHEN count(e.id)>=39 THEN 'Relationship Adventurers'
 WHEN count(e.id)>=26 THEN 'Connection Champions'
 WHEN count(e.id)>=13 THEN 'Love Explorers'
 ELSE 'Getting Started' END AS achievement
 FROM public.bonus_campaign_passports p
 LEFT JOIN public.bonus_campaign_experiences e ON e.passport_id=p.id AND e.archived_at IS NULL
 WHERE p.archived_at IS NULL GROUP BY p.id;

REVOKE ALL ON public.bonus_campaign_passports,public.bonus_campaign_experiences,public.bonus_campaign_photo_submissions,public.bonus_campaign_passport_progress FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.bonus_campaign_experience_guard() RETURNS trigger
 LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
 BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.bonus_campaign_passports p JOIN public.bonus_campaign_subscribers s ON s.id=p.subscriber_id WHERE p.id=NEW.passport_id AND p.archived_at IS NULL AND s.status='confirmed') THEN RAISE EXCEPTION 'Active confirmed passport required' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.bonus_dates_2027 d WHERE d.week=NEW.week AND d.published_at IS NOT NULL AND d.published_at<=now() AND d.social_verified_at IS NOT NULL AND NEW.experienced_on >= (d.published_at AT TIME ZONE 'America/Chicago')::date) OR NEW.experienced_on > (now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Only released, completed experiences may be recorded' USING ERRCODE='23514'; END IF;
 NEW.updated_at=now(); RETURN NEW;
 END $$;

CREATE TRIGGER bonus_campaign_experience_guard BEFORE INSERT OR UPDATE ON public.bonus_campaign_experiences FOR EACH ROW EXECUTE FUNCTION public.bonus_campaign_experience_guard();
COMMIT;
