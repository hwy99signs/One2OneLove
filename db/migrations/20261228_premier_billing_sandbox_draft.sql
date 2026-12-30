-- Sandbox-only billing foundation. No external Stripe objects or entitlement activation.
BEGIN;
CREATE TABLE public.bonus_campaign_billing_config (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), environment text NOT NULL DEFAULT 'sandbox' CHECK(environment='sandbox'), plan_code text NOT NULL DEFAULT 'premium' REFERENCES public.bonus_campaign_membership_plans(code) CHECK(plan_code='premium'), currency text NOT NULL DEFAULT 'USD' CHECK(currency='USD'), unit_amount_cents integer NOT NULL DEFAULT 599 CHECK(unit_amount_cents=599), billing_interval text NOT NULL DEFAULT 'month' CHECK(billing_interval='month'), checkout_enabled boolean NOT NULL DEFAULT false CHECK(checkout_enabled=false), webhook_enabled boolean NOT NULL DEFAULT false CHECK(webhook_enabled=false), stripe_price_id text CHECK(stripe_price_id IS NULL OR stripe_price_id ~ '^price_[A-Za-z0-9]+$'), stripe_product_id text CHECK(stripe_product_id IS NULL OR stripe_product_id ~ '^prod_[A-Za-z0-9]+$'), sandbox_verified boolean NOT NULL DEFAULT false CHECK(sandbox_verified=false), CHECK(stripe_price_id IS NULL AND stripe_product_id IS NULL));

INSERT INTO public.bonus_campaign_billing_config(singleton) VALUES(true);

CREATE TABLE public.bonus_campaign_billing_accounts (member_id uuid PRIMARY KEY REFERENCES public.bonus_campaign_member_entitlements(id), stripe_customer_id text UNIQUE NOT NULL CHECK(stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'), environment text NOT NULL DEFAULT 'sandbox' CHECK(environment='sandbox'), created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE public.bonus_campaign_billing_events (stripe_event_id text PRIMARY KEY CHECK(stripe_event_id ~ '^evt_[A-Za-z0-9]+$'), event_type text NOT NULL CHECK(event_type IN ('checkout.session.completed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed')), livemode boolean NOT NULL CHECK(livemode=false), received_at timestamptz NOT NULL DEFAULT now(), outcome text NOT NULL DEFAULT 'blocked' CHECK(outcome='blocked'));

REVOKE ALL ON public.bonus_campaign_billing_config,public.bonus_campaign_billing_accounts,public.bonus_campaign_billing_events FROM PUBLIC;
COMMIT;
