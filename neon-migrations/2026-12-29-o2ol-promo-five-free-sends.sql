-- One2OneLove Love Note Credit — five free sends per account (owner rule,
-- 2026-12-29). Replaces the 2026-10-07 one-free-send-ever model: every
-- user gets FIVE free Love Note sends; after that, each send deducts the
-- regional price ($0.29 USA & Canada) from the user's Credit wallet.
-- Wallet top-ups carry a $5 minimum purchase (enforced in
-- worker/o2ol-tokens.ts; the smallest package is already $5).
--
-- The promo redemptions table was created with UNIQUE(user_id) and
-- UNIQUE(phone_number), which hard-block a second redemption. Drop both
-- constraints; the five-per-account / five-per-phone allowance is enforced
-- by count in worker/love-note-credit.ts (tryRedeemFirstFreeSend) against
-- CREDIT_CONFIG.promo.freeSendsPerAccount in worker/credit-config.ts.
-- The monthly promo pot ($50) and slot cap (100) are unchanged budget
-- guards. worker/love-note-credit.ts ensureCreditSchema issues the same
-- statements idempotently at runtime; this file is the durable record.

ALTER TABLE public.o2ol_credit_promo_redemptions
  DROP CONSTRAINT IF EXISTS o2ol_credit_promo_redemptions_user_id_key;

ALTER TABLE public.o2ol_credit_promo_redemptions
  DROP CONSTRAINT IF EXISTS o2ol_credit_promo_redemptions_phone_number_key;

CREATE INDEX IF NOT EXISTS idx_o2ol_credit_promo_redemptions_user
  ON public.o2ol_credit_promo_redemptions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_o2ol_credit_promo_redemptions_phone
  ON public.o2ol_credit_promo_redemptions(phone_number, created_at DESC);
