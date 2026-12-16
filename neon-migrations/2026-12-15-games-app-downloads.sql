-- One2OneLove game-app download tracking (2026-12-15).
-- Anonymous counters only (game x event x src). No personal data.
-- The worker also creates these tables lazily (CREATE TABLE IF NOT EXISTS)
-- so the endpoint works before this migration is applied by hand.
CREATE TABLE IF NOT EXISTS games_app_download_counters (
  game text NOT NULL,
  event text NOT NULL,
  src text NOT NULL,
  count bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (game, event, src)
);

-- Download-path faults live here, separate from the statistics,
-- and surface through the admin faults readout.
CREATE TABLE IF NOT EXISTS games_app_faults (
  id bigserial PRIMARY KEY,
  kind text NOT NULL,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);
