-- One paired flyer, two experiences. Private content; no publication.
BEGIN;
CREATE TABLE IF NOT EXISTS public.bonus_campaign_solo_dates (
 week smallint PRIMARY KEY REFERENCES public.bonus_dates_2027(week),
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
 activity text NOT NULL CHECK(length(trim(activity)) BETWEEN 1 AND 1000),
 approved boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bonus_campaign_dual_flyers (
 week smallint NOT NULL REFERENCES public.bonus_dates_2027(week),
 slot smallint NOT NULL CHECK(slot BETWEEN 1 AND 3),
 flyer_no integer GENERATED ALWAYS AS ((week-1)*3+slot) STORED UNIQUE,
 layout text NOT NULL CHECK(layout IN ('vertical','horizontal','diagonal')),
 scheduled_at timestamptz NOT NULL,
 purpose text NOT NULL CHECK(purpose IN ('reveal','tips','reminder')),
 asset_status text NOT NULL DEFAULT 'pending' CHECK(asset_status IN ('pending','draft','approved')),
 publication_enabled boolean NOT NULL DEFAULT false CHECK(publication_enabled=false),
 PRIMARY KEY(week,slot),
 CHECK((slot=1 AND purpose='reveal') OR (slot=2 AND purpose='tips') OR (slot=3 AND purpose='reminder'))
);

REVOKE ALL ON public.bonus_campaign_solo_dates,public.bonus_campaign_dual_flyers FROM PUBLIC;

INSERT INTO public.bonus_campaign_dual_flyers(week,slot,layout,scheduled_at,purpose)
 SELECT d.week,s.slot,(ARRAY['vertical','diagonal','horizontal'])[1+((d.week+s.slot-2)%3)], d.public_not_before+ CASE s.slot WHEN 1 THEN interval '0 hours' WHEN 2 THEN interval '52 hours' ELSE interval '104 hours' END, (ARRAY['reveal','tips','reminder'])[s.slot]
 FROM public.bonus_dates_2027 d CROSS JOIN generate_series(1,3) s(slot)
 ON CONFLICT(week,slot) DO NOTHING;
COMMIT;
