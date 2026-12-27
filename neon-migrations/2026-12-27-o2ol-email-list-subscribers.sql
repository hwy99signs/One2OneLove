-- Email list subscribers — "Join the FREE email list" on /DateIdeas
-- (owner order 2026-12-27, 52 Dates in 52 Weeks Challenge).
--
-- Guest double opt-in list. status moves pending -> confirmed ->
-- unsubscribed; records are NEVER deleted (owner's standing consent
-- rule: opt-outs are marked, never removed). Applied to the prelaunch
-- Neon branch first; production only on owner promotion.
CREATE TABLE IF NOT EXISTS public.email_list_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  first_name text NOT NULL,
  source text NOT NULL DEFAULT 'date-ideas',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'unsubscribed')),
  confirm_token uuid NOT NULL DEFAULT gen_random_uuid(),
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  confirmation_email_state text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS email_list_subscribers_email_lower_key
  ON public.email_list_subscribers (lower(email));
CREATE INDEX IF NOT EXISTS email_list_subscribers_confirm_token_idx
  ON public.email_list_subscribers (confirm_token);
CREATE INDEX IF NOT EXISTS email_list_subscribers_unsubscribe_token_idx
  ON public.email_list_subscribers (unsubscribe_token);
