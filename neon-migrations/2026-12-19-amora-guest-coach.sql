-- Amora guest coach support (owner re-activation order, 2026-12-19).
--
-- public.users.id is a foreign key to neon_auth."user"(id), so a browser
-- guest can never own a public.users row. Amora therefore keys guest
-- conversations by the browser guest UUID in a guest_key column — the
-- same pattern worker/community-chat.ts and worker/voting.ts use — and
-- guest coaching consent lives in its own table.
--
-- The worker also applies this lazily at runtime (ensureGuestCoachSchema
-- in worker/ai.ts, ensureGuestConsentSchema in worker/consents.ts), so
-- this file is the migration of record; running it by hand is optional
-- and idempotent.

ALTER TABLE public.ai_coach_conversations ADD COLUMN IF NOT EXISTS guest_key text;
ALTER TABLE public.ai_coach_messages ADD COLUMN IF NOT EXISTS guest_key text;
ALTER TABLE public.ai_coach_conversations ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.ai_coach_messages ALTER COLUMN user_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ai_coach_conversations_guest
  ON public.ai_coach_conversations(guest_key, updated_at DESC)
  WHERE guest_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.coaching_guest_consents(
  guest_key text PRIMARY KEY,
  consent_version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  source text,
  user_agent text
);
