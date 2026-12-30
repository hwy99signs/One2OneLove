-- Isolated 2027 prelaunch database only; outbound and release hard-locked.
BEGIN;
CREATE TABLE IF NOT EXISTS public.bonus_campaign_subscribers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text NOT NULL UNIQUE CHECK(email=lower(btrim(email)) AND length(email) BETWEEN 3 AND 254),
 first_name text NOT NULL CHECK(length(btrim(first_name)) BETWEEN 1 AND 80),
 language text NOT NULL DEFAULT 'en' CHECK(language IN ('en','es')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','unsubscribed')),
 consent_version text NOT NULL CHECK(consent_version='2027-weekly-v1'),
 consent_at timestamptz NOT NULL DEFAULT now(),
 confirmed_at timestamptz,
 unsubscribed_at timestamptz,
 confirmation_token_hash text UNIQUE,
 confirmation_expires_at timestamptz,
 CHECK(status<>'confirmed' OR confirmed_at IS NOT NULL),
 CHECK(status<>'unsubscribed' OR unsubscribed_at IS NOT NULL),
 CHECK((confirmation_token_hash IS NULL)=(confirmation_expires_at IS NULL))
);

CREATE TABLE IF NOT EXISTS public.bonus_campaign_delivery_ledger (
 week smallint NOT NULL REFERENCES public.bonus_dates_2027(week),
 subscriber_id uuid NOT NULL REFERENCES public.bonus_campaign_subscribers(id),
 state text NOT NULL DEFAULT 'blocked' CHECK(state IN ('blocked','queued','sending','sent','failed','unknown','suppressed')),
 idempotency_key uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 provider_message_id text UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(week,subscriber_id),
 CHECK(state<>'sent' OR provider_message_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.bonus_campaign_controls (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 outbound_enabled boolean NOT NULL DEFAULT false CHECK(outbound_enabled=false),
 public_release_enabled boolean NOT NULL DEFAULT false CHECK(public_release_enabled=false),
 subscriber_access_enabled boolean NOT NULL DEFAULT false CHECK(subscriber_access_enabled=false)
);

INSERT INTO public.bonus_campaign_controls(singleton) VALUES(true) ON CONFLICT DO NOTHING;

REVOKE ALL ON public.bonus_campaign_subscribers,public.bonus_campaign_delivery_ledger,public.bonus_campaign_controls FROM PUBLIC;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='bonus_campaign_signup') THEN CREATE ROLE bonus_campaign_signup NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS; END IF; END $$;

GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_signup;

GRANT USAGE ON SCHEMA public TO bonus_campaign_signup;

CREATE OR REPLACE FUNCTION public.bonus_campaign_register(p_email text,p_first_name text,p_language text,p_consent_version text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF p_email IS NULL OR p_first_name IS NULL OR p_language IS NULL OR p_consent_version IS DISTINCT FROM '2027-weekly-v1' OR p_language NOT IN ('en','es') OR length(btrim(p_first_name)) NOT BETWEEN 1 AND 80 OR length(btrim(p_email)) NOT BETWEEN 3 AND 254 OR btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN
 RAISE EXCEPTION 'Invalid registration' USING ERRCODE='22023';
 END IF;
 INSERT INTO public.bonus_campaign_subscribers(email,first_name,language,consent_version)
 VALUES(lower(btrim(p_email)),btrim(p_first_name),p_language,p_consent_version)
 ON CONFLICT(email) DO NOTHING;
END $$;

REVOKE ALL ON FUNCTION public.bonus_campaign_register(text,text,text,text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_register(text,text,text,text) TO bonus_campaign_signup;
COMMIT;
