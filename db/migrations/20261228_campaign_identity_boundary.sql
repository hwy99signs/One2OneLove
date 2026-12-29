-- Identity mapping and separate opt-in event storage. No dating profile creation or user grants.
BEGIN;
CREATE TABLE public.bonus_campaign_identity_links (
 member_id uuid NOT NULL REFERENCES public.bonus_campaign_member_entitlements(id),
 platform text NOT NULL CHECK(platform IN ('one2onelove','mymatchiq')),
 platform_subject text NOT NULL CHECK(length(trim(platform_subject)) BETWEEN 1 AND 255),
 linked_at timestamptz NOT NULL DEFAULT now(),
 verified_at timestamptz,
 revoked_at timestamptz,
 PRIMARY KEY(member_id,platform),
 UNIQUE(platform,platform_subject),
 CHECK(verified_at IS NULL OR verified_at>=linked_at),
 CHECK(revoked_at IS NULL OR revoked_at>=linked_at)
);

CREATE TABLE public.bonus_campaign_dating_optin_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES public.bonus_campaign_member_entitlements(id),decision text NOT NULL CHECK(decision IN ('granted','withdrawn')),terms_version text NOT NULL CHECK(length(trim(terms_version)) BETWEEN 1 AND 80),recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX bonus_campaign_dating_optin_member_idx ON public.bonus_campaign_dating_optin_events(member_id,recorded_at DESC,id);

CREATE OR REPLACE FUNCTION public.bonus_campaign_member_access(p_subject text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT jsonb_build_object('available',false,'plan',NULL,'features','[]'::jsonb,'datingProfileActivation',false)
 WHERE NOT EXISTS (SELECT 1 FROM public.bonus_campaign_membership_access_controls WHERE singleton AND identity_enabled)
 UNION ALL
 SELECT jsonb_build_object('available',true,'plan',m.plan_code,'features',COALESCE((SELECT jsonb_agg(e.feature_code ORDER BY e.feature_code) FROM public.bonus_campaign_active_entitlements e WHERE e.central_subject=m.central_subject),'[]'::jsonb),'datingProfileActivation',false)
 FROM public.bonus_campaign_member_entitlements m
 JOIN public.bonus_campaign_membership_access_controls c ON c.singleton AND c.identity_enabled
 WHERE m.central_subject=p_subject AND m.status='active' AND (m.plan_code='free' OR c.billing_enabled)
 LIMIT 1
 $$;

REVOKE ALL ON public.bonus_campaign_identity_links,public.bonus_campaign_dating_optin_events FROM PUBLIC;

REVOKE ALL ON FUNCTION public.bonus_campaign_member_access(text) FROM PUBLIC;

CREATE ROLE bonus_campaign_member_lookup NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_member_lookup;

GRANT USAGE ON SCHEMA public TO bonus_campaign_member_lookup;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_member_access(text) TO bonus_campaign_member_lookup;
COMMIT;
