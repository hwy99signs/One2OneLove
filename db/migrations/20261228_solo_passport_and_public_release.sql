-- Private solo passports and approved, synchronized solo release. No participant grants or activation.
BEGIN;
CREATE OR REPLACE VIEW public.bonus_campaign_solo_public AS SELECT s.week,s.title,s.activity,d.published_at FROM public.bonus_campaign_solo_dates s JOIN public.bonus_dates_2027_public d USING(week) WHERE s.approved=true;

REVOKE ALL ON public.bonus_campaign_solo_public FROM PUBLIC;

GRANT SELECT ON public.bonus_campaign_solo_public TO bonus_dates_public_reader;

CREATE TABLE IF NOT EXISTS public.bonus_campaign_solo_passports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),subscriber_id uuid NOT NULL UNIQUE REFERENCES public.bonus_campaign_subscribers(id),created_at timestamptz NOT NULL DEFAULT now(),archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.bonus_campaign_solo_experiences (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),passport_id uuid NOT NULL REFERENCES public.bonus_campaign_solo_passports(id),week smallint NOT NULL REFERENCES public.bonus_campaign_solo_dates(week),experienced_on date NOT NULL CHECK(experienced_on BETWEEN DATE '2027-01-04' AND DATE '2028-01-02'),notes text NOT NULL CHECK(length(trim(notes)) BETWEEN 1 AND 4000),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),archived_at timestamptz,UNIQUE(passport_id,week)
);

CREATE OR REPLACE FUNCTION public.bonus_campaign_solo_experience_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_controls WHERE singleton AND subscriber_access_enabled) THEN RAISE EXCEPTION 'Solo passport access disabled' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_solo_passports p JOIN public.bonus_campaign_subscribers s ON s.id=p.subscriber_id WHERE p.id=NEW.passport_id AND p.archived_at IS NULL AND s.status='confirmed') THEN RAISE EXCEPTION 'Active confirmed passport required' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_solo_public d WHERE d.week=NEW.week AND NEW.experienced_on >= (d.published_at AT TIME ZONE 'America/Chicago')::date AND NEW.experienced_on <= (now() AT TIME ZONE 'America/Chicago')::date) THEN RAISE EXCEPTION 'Released solo date required' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' AND (OLD.passport_id<>NEW.passport_id OR OLD.week<>NEW.week OR OLD.id<>NEW.id) THEN RAISE EXCEPTION 'Experience identity immutable' USING ERRCODE='23514'; END IF;
 NEW.updated_at=now(); RETURN NEW;
END $$;

CREATE TRIGGER bonus_campaign_solo_experience_guard BEFORE INSERT OR UPDATE ON public.bonus_campaign_solo_experiences FOR EACH ROW EXECUTE FUNCTION public.bonus_campaign_solo_experience_guard();

CREATE VIEW public.bonus_campaign_solo_passport_progress AS SELECT p.id AS passport_id,count(e.id)::integer AS completed_weeks,CASE WHEN count(e.id)>=52 THEN 'I Date Me Ambassador' WHEN count(e.id)>=39 THEN 'Independent Adventurer' WHEN count(e.id)>=26 THEN 'Confidence Champion' WHEN count(e.id)>=13 THEN 'Self-Love Explorer' ELSE 'Getting Started' END AS achievement FROM public.bonus_campaign_solo_passports p JOIN public.bonus_campaign_subscribers s ON s.id=p.subscriber_id AND s.status='confirmed' LEFT JOIN public.bonus_campaign_solo_experiences e ON e.passport_id=p.id AND e.archived_at IS NULL WHERE p.archived_at IS NULL GROUP BY p.id;

REVOKE ALL ON public.bonus_campaign_solo_passports,public.bonus_campaign_solo_experiences,public.bonus_campaign_solo_passport_progress FROM PUBLIC;

REVOKE ALL ON FUNCTION public.bonus_campaign_solo_experience_guard() FROM PUBLIC;
COMMIT;
