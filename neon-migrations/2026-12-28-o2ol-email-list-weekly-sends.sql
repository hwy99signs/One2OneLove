-- Weekly date-idea email runs + per-subscriber sends
-- (52 Dates in 52 Weeks Challenge; owner approved the mailing system
-- 2026-12-28). One run per campaign week (UNIQUE week) and one send row
-- per subscriber per week (UNIQUE week + subscriber) make every run
-- idempotent — nobody is emailed the same week twice. In prelaunch
-- (O2OL_PRELAUNCH_NO_OUTBOUND on) sends are recorded with state
-- 'stubbed_prelaunch_no_outbound': the run records what WOULD have
-- been sent and no email leaves. Applied to the prelaunch Neon branch
-- first; production only on owner promotion. The worker also ensures
-- this schema at runtime (worker/email-list-weekly.ts).
CREATE TABLE IF NOT EXISTS public.email_list_weekly_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week integer NOT NULL UNIQUE,
  send_monday date NOT NULL,
  subject text NOT NULL,
  date_title text NOT NULL,
  map_date_title text,
  title_mismatch boolean NOT NULL DEFAULT false,
  trigger_source text NOT NULL DEFAULT 'cron',
  mode text NOT NULL DEFAULT 'sent',
  recipients_total integer NOT NULL DEFAULT 0,
  sent_count integer NOT NULL DEFAULT 0,
  stubbed_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  bonus_idea_id uuid
);

CREATE TABLE IF NOT EXISTS public.email_list_weekly_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid,
  week integer NOT NULL,
  subscriber_id uuid NOT NULL,
  email text NOT NULL,
  state text NOT NULL,
  resend_id text,
  unsubscribe_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (week, subscriber_id)
);
