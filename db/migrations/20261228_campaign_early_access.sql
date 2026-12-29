-- Private weekly early access. No token delivery or public release activation. Both roles remain NOLOGIN.
BEGIN;
CREATE TABLE public.bonus_campaign_early_access_tokens (
 token_hash text PRIMARY KEY CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 subscriber_id uuid NOT NULL REFERENCES public.bonus_campaign_subscribers(id),
 week smallint NOT NULL REFERENCES public.bonus_dates_2027(week),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 CHECK(expires_at>created_at AND expires_at<=created_at+interval '48 hours'),
 CHECK(revoked_at IS NULL OR revoked_at>=created_at)
);

CREATE INDEX bonus_campaign_early_access_sub_idx ON public.bonus_campaign_early_access_tokens(subscriber_id,week);

CREATE FUNCTION public.bonus_campaign_read_early_pair(p_hash text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT jsonb_build_object('week',d.week,'couples',jsonb_build_object('title',d.title,'content',jsonb_build_object('summary',d.content->'summary','duration',d.content->'duration','budget',d.content->'budget','steps',d.content->'steps','conversation',d.content->'conversation','affordableAlternative',d.content->'affordableAlternative')),'solo',jsonb_build_object('title',solo.title,'activity',solo.activity),'publicNotBefore',d.public_not_before)
 FROM public.bonus_campaign_early_access_tokens t
 JOIN public.bonus_campaign_subscribers s ON s.id=t.subscriber_id AND s.status='confirmed'
 JOIN public.bonus_dates_2027 d ON d.week=t.week AND d.approved_at IS NOT NULL AND d.approved_at<=now()
 JOIN public.bonus_campaign_solo_dates solo ON solo.week=d.week AND solo.approved
 JOIN public.bonus_campaign_controls c ON c.singleton AND c.subscriber_access_enabled
 WHERE p_hash ~ '^[0-9a-f]{64}$' AND t.token_hash=p_hash AND t.revoked_at IS NULL AND t.expires_at>now() AND t.created_at<=now()
 AND now()>=d.subscriber_release_at AND now()<d.public_not_before AND d.published_at IS NULL
 $$;

CREATE FUNCTION public.bonus_campaign_issue_early_token(p_subscriber uuid,p_week smallint,p_hash text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_week IS NULL OR p_week NOT BETWEEN 1 AND 52 THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_controls WHERE singleton AND subscriber_access_enabled) THEN RETURN false; END IF;
 PERFORM 1 FROM public.bonus_campaign_subscribers WHERE id=p_subscriber AND status='confirmed' FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_dates_2027 d JOIN public.bonus_campaign_solo_dates s USING(week) WHERE d.week=p_week AND d.approved_at IS NOT NULL AND d.approved_at<=now() AND s.approved AND now()>=d.subscriber_release_at AND now()<d.public_not_before AND d.published_at IS NULL) THEN RETURN false; END IF;
 INSERT INTO public.bonus_campaign_early_access_tokens(token_hash,subscriber_id,week,expires_at)
 SELECT p_hash,p_subscriber,p_week,least(now()+interval '48 hours',public_not_before) FROM public.bonus_dates_2027 WHERE week=p_week ON CONFLICT(token_hash) DO NOTHING;
 RETURN FOUND;
END $$;

REVOKE ALL ON public.bonus_campaign_early_access_tokens FROM PUBLIC;

REVOKE ALL ON FUNCTION public.bonus_campaign_read_early_pair(text),public.bonus_campaign_issue_early_token(uuid,smallint,text) FROM PUBLIC;

CREATE ROLE bonus_campaign_early_reader NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

CREATE ROLE bonus_campaign_early_issuer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_early_reader,bonus_campaign_early_issuer;

GRANT USAGE ON SCHEMA public TO bonus_campaign_early_reader,bonus_campaign_early_issuer;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_read_early_pair(text) TO bonus_campaign_early_reader;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_issue_early_token(uuid,smallint,text) TO bonus_campaign_early_issuer;
COMMIT;
