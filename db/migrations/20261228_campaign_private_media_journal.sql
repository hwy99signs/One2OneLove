-- New private media model for both tracks; legacy couples photo table remains untouched and unexposed. No upload, public access, or participant role grants.
BEGIN;
CREATE TABLE public.bonus_campaign_media_controls(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),uploads_enabled boolean NOT NULL DEFAULT false CHECK(uploads_enabled=false),private_reads_enabled boolean NOT NULL DEFAULT false CHECK(private_reads_enabled=false),spotlight_enabled boolean NOT NULL DEFAULT false CHECK(spotlight_enabled=false));

INSERT INTO public.bonus_campaign_media_controls(singleton) VALUES(true);

CREATE TABLE public.bonus_campaign_private_photos(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),couples_experience_id uuid REFERENCES public.bonus_campaign_experiences(id),solo_experience_id uuid REFERENCES public.bonus_campaign_solo_experiences(id),object_key text NOT NULL UNIQUE CHECK(object_key ~ '^bonus-campaign-prelaunch/private/[0-9a-f-]{36}$'),media_type text NOT NULL CHECK(media_type IN ('image/jpeg','image/png','image/webp')),bytes integer NOT NULL CHECK(bytes BETWEEN 1 AND 10485760),sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),storage_state text NOT NULL DEFAULT 'pending' CHECK(storage_state IN ('pending','stored','failed','removed')),moderation_state text NOT NULL DEFAULT 'private' CHECK(moderation_state IN ('private','pending','approved','rejected','withdrawn')),created_at timestamptz NOT NULL DEFAULT now(),archived_at timestamptz,
 CHECK(num_nonnulls(couples_experience_id,solo_experience_id)=1),
 CHECK(moderation_state<>'approved' OR (storage_state='stored' AND archived_at IS NULL))
);

CREATE TABLE public.bonus_campaign_photo_consent_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,photo_id uuid NOT NULL REFERENCES public.bonus_campaign_private_photos(id),participant_slot smallint NOT NULL CHECK(participant_slot IN (1,2)),decision text NOT NULL CHECK(decision IN ('granted','withdrawn')),terms_version text NOT NULL CHECK(terms_version='2027-spotlight-v1'),recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX bonus_campaign_photo_consent_latest_idx ON public.bonus_campaign_photo_consent_events(photo_id,participant_slot,id DESC);

CREATE VIEW public.bonus_campaign_photo_consent_current AS SELECT DISTINCT ON(photo_id,participant_slot) photo_id,participant_slot,decision FROM public.bonus_campaign_photo_consent_events ORDER BY photo_id,participant_slot,id DESC;

CREATE VIEW public.bonus_campaign_spotlight_eligible AS SELECT p.id,p.object_key,p.media_type FROM public.bonus_campaign_private_photos p JOIN public.bonus_campaign_media_controls c ON c.singleton AND c.spotlight_enabled JOIN public.bonus_campaign_controls g ON g.singleton AND g.public_release_enabled WHERE p.storage_state='stored' AND p.moderation_state='approved' AND p.archived_at IS NULL AND EXISTS(SELECT 1 FROM public.bonus_campaign_photo_consent_current x WHERE x.photo_id=p.id AND x.participant_slot=1 AND x.decision='granted') AND (p.solo_experience_id IS NOT NULL OR EXISTS(SELECT 1 FROM public.bonus_campaign_photo_consent_current x WHERE x.photo_id=p.id AND x.participant_slot=2 AND x.decision='granted')) AND (EXISTS(SELECT 1 FROM public.bonus_campaign_experiences e JOIN public.bonus_campaign_passports pass ON pass.id=e.passport_id JOIN public.bonus_campaign_subscribers s ON s.id=pass.subscriber_id AND s.status='confirmed' JOIN public.bonus_campaign_paired_public d ON d.week=e.week WHERE e.id=p.couples_experience_id AND e.archived_at IS NULL AND pass.archived_at IS NULL) OR EXISTS(SELECT 1 FROM public.bonus_campaign_solo_experiences e JOIN public.bonus_campaign_solo_passports pass ON pass.id=e.passport_id JOIN public.bonus_campaign_subscribers s ON s.id=pass.subscriber_id AND s.status='confirmed' JOIN public.bonus_campaign_paired_public d ON d.week=e.week WHERE e.id=p.solo_experience_id AND e.archived_at IS NULL AND pass.archived_at IS NULL));

CREATE TABLE public.bonus_campaign_private_journal (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),couples_passport_id uuid REFERENCES public.bonus_campaign_passports(id),solo_passport_id uuid REFERENCES public.bonus_campaign_solo_passports(id),entry_date date NOT NULL,heading text NOT NULL CHECK(length(trim(heading)) BETWEEN 1 AND 160),body text NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 10000),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),archived_at timestamptz,CHECK(num_nonnulls(couples_passport_id,solo_passport_id)=1)
);

CREATE TABLE public.bonus_campaign_memory_book_drafts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),couples_passport_id uuid UNIQUE REFERENCES public.bonus_campaign_passports(id),solo_passport_id uuid UNIQUE REFERENCES public.bonus_campaign_solo_passports(id),title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),include_photos boolean NOT NULL DEFAULT false,include_journal boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),CHECK(num_nonnulls(couples_passport_id,solo_passport_id)=1)
);

REVOKE ALL ON public.bonus_campaign_media_controls,public.bonus_campaign_private_photos,public.bonus_campaign_photo_consent_events,public.bonus_campaign_photo_consent_current,public.bonus_campaign_spotlight_eligible,public.bonus_campaign_private_journal,public.bonus_campaign_memory_book_drafts FROM PUBLIC;
COMMIT;
