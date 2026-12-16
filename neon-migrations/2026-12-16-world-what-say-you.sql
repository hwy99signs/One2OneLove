-- WORLD WHAT SAY YOU: world voting game (owner order 2026-12-16)
-- Target: Neon project red-feather-80645172 (One2OneLove), database one2onelove.
-- Additive only: creates 2 new tables + indexes and seeds 26 general-interest
-- YES/NO world questions. No politics, no real elections, no named politicians.
-- Idempotent: safe to run more than once. Does not alter or delete existing data.
-- Apply to the PRELAUNCH database first; apply to production only at promotion.
-- Served by worker/world-what-say-you.ts at /api/world-what-say-you.

CREATE TABLE IF NOT EXISTS public.wwsy_questions (
  id bigserial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  question text NOT NULL,
  category text NOT NULL DEFAULT 'everyday-life',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft','active','archived')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wwsy_votes (
  id bigserial PRIMARY KEY,
  question_id bigint NOT NULL REFERENCES public.wwsy_questions(id) ON DELETE CASCADE,
  choice text NOT NULL CHECK (choice IN ('yes','no')),
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  voter_key text NOT NULL,
  country_code char(2) NOT NULL DEFAULT 'ZZ',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(question_id, voter_key)
);

CREATE INDEX IF NOT EXISTS idx_wwsy_questions_active_order ON public.wwsy_questions(status, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_wwsy_votes_question_country ON public.wwsy_votes(question_id, country_code);
CREATE INDEX IF NOT EXISTS idx_wwsy_votes_question_choice ON public.wwsy_votes(question_id, choice);

INSERT INTO public.wwsy_questions (slug, question, category, status, sort_order) VALUES
('wwsy-q001', 'Should every home have a garden?', 'everyday-life', 'active', 10),
('wwsy-q002', 'Should everyone learn to swim as a child?', 'everyday-life', 'active', 20),
('wwsy-q003', 'Should breakfast be the biggest meal of the day?', 'food', 'active', 30),
('wwsy-q004', 'Should every neighborhood have a weekly street market?', 'everyday-life', 'active', 40),
('wwsy-q005', 'Should every child learn to play a musical instrument?', 'school-learning', 'active', 50),
('wwsy-q006', 'Should every child learn to cook before age fifteen?', 'school-learning', 'active', 60),
('wwsy-q007', 'Should handwriting still be taught in every school?', 'school-learning', 'active', 70),
('wwsy-q008', 'Should school start later in the morning for teenagers?', 'school-learning', 'active', 80),
('wwsy-q009', 'Should the work week be four days long everywhere?', 'work', 'active', 90),
('wwsy-q010', 'Should everyone get a one-hour lunch break every workday?', 'work', 'active', 100),
('wwsy-q011', 'Should naps be allowed during the workday?', 'work', 'active', 110),
('wwsy-q012', 'Should retirement age be the same in every country?', 'work', 'active', 120),
('wwsy-q013', 'Should every person live in another country for at least one year?', 'travel-places', 'active', 130),
('wwsy-q014', 'Should public transportation be free in every city?', 'travel-places', 'active', 140),
('wwsy-q015', 'Should every city have a library that stays open all night?', 'travel-places', 'active', 150),
('wwsy-q016', 'Should the whole world drive on the same side of the road?', 'travel-places', 'active', 160),
('wwsy-q017', 'Should street food be available in every city?', 'food', 'active', 170),
('wwsy-q018', 'Should every family eat at least one meal together every day?', 'food', 'active', 180),
('wwsy-q019', 'Should coffee shops open before sunrise everywhere?', 'food', 'active', 190),
('wwsy-q020', 'Should every country plant more trees than it cuts down each year?', 'our-planet', 'active', 200),
('wwsy-q021', 'Should every beach in the world be free for everyone to visit?', 'our-planet', 'active', 210),
('wwsy-q022', 'Should every city have more parks than parking lots?', 'our-planet', 'active', 220),
('wwsy-q023', 'Should the internet be free for everyone on Earth?', 'technology-future', 'active', 230),
('wwsy-q024', 'Should humans try to live on Mars within the next fifty years?', 'technology-future', 'active', 240),
('wwsy-q025', 'Should the whole world use one time zone?', 'technology-future', 'active', 250),
('wwsy-q026', 'Should every country use the same emergency phone number?', 'technology-future', 'active', 260)
ON CONFLICT (slug) DO UPDATE SET
  question = EXCLUDED.question,
  category = EXCLUDED.category,
  status = EXCLUDED.status,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

-- Verification (run after applying):
-- SELECT count(*) FROM public.wwsy_questions WHERE status='active';  -- expect 26
