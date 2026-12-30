BEGIN;
CREATE VIEW public.bonus_dates_2027_admin_schedule AS SELECT week,title,subscriber_release_at,public_not_before AS monday_flyer_at,((public_not_before AT TIME ZONE 'America/Chicago')::date + 2 + time '12:00') AT TIME ZONE 'America/Chicago' AS wednesday_flyer_at,((public_not_before AT TIME ZONE 'America/Chicago')::date + 4 + time '16:00') AT TIME ZONE 'America/Chicago' AS friday_flyer_at,((public_not_before AT TIME ZONE 'America/Chicago')::date + 6 + time '12:00') AT TIME ZONE 'America/Chicago' AS community_spotlight_at,social_verified_at,published_at FROM public.bonus_dates_2027;
REVOKE ALL ON public.bonus_dates_2027_admin_schedule FROM PUBLIC;
COMMIT;
