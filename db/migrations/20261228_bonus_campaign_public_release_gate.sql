-- Apply only to isolated campaign database; hard prelaunch lock remains false.
BEGIN;
CREATE OR REPLACE VIEW public.bonus_dates_2027_public AS
SELECT d.week,d.title,d.content,d.published_at
FROM public.bonus_dates_2027 d
WHERE d.published_at IS NOT NULL AND d.published_at<=now()
 AND d.social_verified_at IS NOT NULL
 AND d.social_post_id IS NOT NULL
 AND d.published_at>=d.public_not_before
 AND d.published_at>=d.social_verified_at
 AND EXISTS (SELECT 1 FROM public.bonus_campaign_controls c WHERE c.singleton=true AND c.public_release_enabled=true);
REVOKE ALL ON public.bonus_dates_2027_public FROM PUBLIC;
COMMIT;
