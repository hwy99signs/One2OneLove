-- Approved introductory pricing; checkout remains hard locked.
BEGIN;
ALTER TABLE public.bonus_campaign_membership_plans DROP CONSTRAINT bonus_campaign_membership_plans_check;
UPDATE public.bonus_campaign_membership_plans SET monthly_price_cents=599 WHERE code='premium' AND monthly_price_cents=500 AND checkout_enabled=false;
ALTER TABLE public.bonus_campaign_membership_plans ADD CONSTRAINT bonus_campaign_membership_plans_price_check CHECK((code='free' AND monthly_price_cents=0) OR (code='premium' AND monthly_price_cents=599));
COMMIT;
