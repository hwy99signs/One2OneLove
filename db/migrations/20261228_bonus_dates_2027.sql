-- Review migration only. Apply to isolated Neon prelaunch database, never production automatically.
BEGIN;
CREATE TABLE IF NOT EXISTS bonus_dates_2027 (
  week smallint PRIMARY KEY CHECK (week BETWEEN 1 AND 52),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  approved_at timestamptz NOT NULL,
  subscriber_release_at timestamptz NOT NULL,
  public_not_before timestamptz NOT NULL,
  social_post_id text,
  social_verified_at timestamptz,
  published_at timestamptz,
  CHECK (subscriber_release_at < public_not_before),
  CHECK (published_at IS NULL OR (social_post_id IS NOT NULL AND social_verified_at IS NOT NULL AND published_at >= social_verified_at AND published_at >= public_not_before))
);
REVOKE ALL ON bonus_dates_2027 FROM PUBLIC;
CREATE OR REPLACE VIEW bonus_dates_2027_public AS
SELECT week,title,content,published_at FROM bonus_dates_2027
WHERE published_at IS NOT NULL AND published_at <= now() AND social_verified_at IS NOT NULL;
REVOKE ALL ON bonus_dates_2027_public FROM PUBLIC;
-- Explicit least-privilege grants must be reviewed against actual worker roles.
-- No seed titles here: this repository is public.
COMMIT;
