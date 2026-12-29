-- Prelaunch draft only. All activation flags and eligibility hard-locked; a separately reviewed migration is required for any activation.
BEGIN;
CREATE TABLE IF NOT EXISTS public.bonus_campaign_membership_plans (
 code text PRIMARY KEY CHECK(code IN ('free','premium')),
 monthly_price_cents integer NOT NULL,
 currency text NOT NULL DEFAULT 'USD' CHECK(currency='USD'),
 billing_unit text NOT NULL DEFAULT 'couple' CHECK(billing_unit='couple'),
 checkout_enabled boolean NOT NULL DEFAULT false CHECK(checkout_enabled=false),
 CHECK((code='free' AND monthly_price_cents=0) OR (code='premium' AND monthly_price_cents=500))
);

INSERT INTO public.bonus_campaign_membership_plans(code,monthly_price_cents) VALUES('free',0),('premium',500) ON CONFLICT(code) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.bonus_campaign_championship_config (
 season integer PRIMARY KEY CHECK(season=2027),
 eligibility_mode text NOT NULL DEFAULT 'undecided' CHECK(eligibility_mode='undecided'),
 legal_review_status text NOT NULL DEFAULT 'pending' CHECK(legal_review_status='pending'),
 processor_review_status text NOT NULL DEFAULT 'pending' CHECK(processor_review_status='pending'),
 owner_approved boolean NOT NULL DEFAULT false CHECK(owner_approved=false),
 entries_enabled boolean NOT NULL DEFAULT false CHECK(entries_enabled=false),
 payouts_enabled boolean NOT NULL DEFAULT false CHECK(payouts_enabled=false),
 leaderboard_enabled boolean NOT NULL DEFAULT false CHECK(leaderboard_enabled=false),
 prize_funding_verified boolean NOT NULL DEFAULT false CHECK(prize_funding_verified=false)
);

INSERT INTO public.bonus_campaign_championship_config(season) VALUES(2027) ON CONFLICT(season) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.bonus_campaign_championship_prize_draft (
 season integer NOT NULL REFERENCES public.bonus_campaign_championship_config(season),
 place smallint NOT NULL CHECK(place BETWEEN 1 AND 3),
 amount_cents integer NOT NULL CHECK(amount_cents>0),
 currency text NOT NULL DEFAULT 'USD' CHECK(currency='USD'),
 PRIMARY KEY(season,place),
 CHECK((place=1 AND amount_cents=100000) OR (place=2 AND amount_cents=50000) OR (place=3 AND amount_cents=25000))
);

INSERT INTO public.bonus_campaign_championship_prize_draft(season,place,amount_cents) VALUES(2027,1,100000),(2027,2,50000),(2027,3,25000) ON CONFLICT(season,place) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.bonus_campaign_championship_rubric_draft (
 season integer NOT NULL REFERENCES public.bonus_campaign_championship_config(season),
 category text NOT NULL,
 max_points integer NOT NULL,
 PRIMARY KEY(season,category),
 CHECK((category='completed_dates' AND max_points=520) OR (category='reflection' AND max_points=200) OR (category='creativity' AND max_points=150) OR (category='consistency' AND max_points=80) OR (category='year_review' AND max_points=50))
);

INSERT INTO public.bonus_campaign_championship_rubric_draft(season,category,max_points) VALUES(2027,'completed_dates',520),(2027,'reflection',200),(2027,'creativity',150),(2027,'consistency',80),(2027,'year_review',50) ON CONFLICT(season,category) DO NOTHING;

REVOKE ALL ON public.bonus_campaign_membership_plans,public.bonus_campaign_championship_config,public.bonus_campaign_championship_prize_draft,public.bonus_campaign_championship_rubric_draft FROM PUBLIC;
COMMIT;
