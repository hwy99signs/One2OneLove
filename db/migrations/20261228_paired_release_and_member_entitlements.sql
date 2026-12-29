-- Draft entitlements only; hard database locks require reviewed migration before activation.
BEGIN;
CREATE VIEW public.bonus_campaign_paired_public AS SELECT d.week,d.title,d.content,d.published_at,s.title AS solo_title,s.activity AS solo_activity FROM public.bonus_dates_2027_public d JOIN public.bonus_campaign_solo_public s USING(week);

REVOKE ALL ON public.bonus_campaign_paired_public FROM PUBLIC;

GRANT SELECT ON public.bonus_campaign_paired_public TO bonus_dates_public_reader;

CREATE TABLE public.bonus_campaign_membership_access_controls (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),identity_enabled boolean NOT NULL DEFAULT false CHECK(identity_enabled=false),billing_enabled boolean NOT NULL DEFAULT false CHECK(billing_enabled=false),cross_platform_enabled boolean NOT NULL DEFAULT false CHECK(cross_platform_enabled=false),ai_entitlements_enabled boolean NOT NULL DEFAULT false CHECK(ai_entitlements_enabled=false));

INSERT INTO public.bonus_campaign_membership_access_controls(singleton) VALUES(true);

CREATE TABLE public.bonus_campaign_member_entitlements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),central_subject text NOT NULL UNIQUE CHECK(length(trim(central_subject)) BETWEEN 1 AND 255),plan_code text NOT NULL REFERENCES public.bonus_campaign_membership_plans(code),status text NOT NULL DEFAULT 'pending' CHECK(status='pending'),created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE public.bonus_campaign_plan_features (plan_code text NOT NULL REFERENCES public.bonus_campaign_membership_plans(code),feature_code text NOT NULL,PRIMARY KEY(plan_code,feature_code),CHECK(feature_code IN ('couples_dates','solo_dates','basic_passport','dating_opt_in','basic_matching','basic_messaging','advanced_passport','amora_expanded','bianca_expanded','compatibility_insights','personalized_dates','advanced_journal','expanded_album','digital_yearbook','achievement_reports')));

INSERT INTO public.bonus_campaign_plan_features(plan_code,feature_code) SELECT p.code,f.feature FROM public.bonus_campaign_membership_plans p CROSS JOIN unnest(ARRAY['couples_dates','solo_dates','basic_passport','dating_opt_in','basic_matching','basic_messaging']) f(feature) UNION ALL SELECT 'premium',unnest(ARRAY['advanced_passport','amora_expanded','bianca_expanded','compatibility_insights','personalized_dates','advanced_journal','expanded_album','digital_yearbook','achievement_reports']);

CREATE VIEW public.bonus_campaign_active_entitlements AS SELECT m.central_subject,f.feature_code FROM public.bonus_campaign_member_entitlements m JOIN public.bonus_campaign_plan_features f ON f.plan_code=m.plan_code JOIN public.bonus_campaign_membership_access_controls c ON c.singleton AND c.identity_enabled AND (m.plan_code='free' OR c.billing_enabled) WHERE m.status='active' AND (f.feature_code NOT IN ('dating_opt_in','basic_matching','basic_messaging','bianca_expanded') OR c.cross_platform_enabled) AND (f.feature_code NOT IN ('amora_expanded','bianca_expanded') OR c.ai_entitlements_enabled);

REVOKE ALL ON public.bonus_campaign_membership_access_controls,public.bonus_campaign_member_entitlements,public.bonus_campaign_plan_features,public.bonus_campaign_active_entitlements FROM PUBLIC;
COMMIT;
