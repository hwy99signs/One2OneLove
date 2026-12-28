-- Bonus Date Ideas (owner design 2026-12-28). Bonus ideas are NOT part
-- of the 52 weekly library dates; they live in their own table and move
-- draft -> emailed -> published: a bonus goes out to confirmed email
-- subscribers first (inside a weekly email run), and only after that
-- may it be published to the Bonus Date Ideas section of /DateIdeas.
-- The public API serves status='published' rows only. Applied to the
-- prelaunch Neon branch first; production only on owner promotion. The
-- worker also ensures this schema at runtime
-- (worker/date-idea-bonus.ts).
CREATE TABLE IF NOT EXISTS public.date_idea_bonus_ideas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  duration text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'emailed', 'published')),
  emailed_week integer,
  emailed_run_id uuid,
  emailed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS date_idea_bonus_ideas_status_idx
  ON public.date_idea_bonus_ideas (status, published_at DESC);
