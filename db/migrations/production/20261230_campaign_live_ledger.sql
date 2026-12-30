-- Production campaign candidate only. Apply only on bonus-dates-2027-production after verifying empty ledgers. No activation.
BEGIN;
ALTER TABLE public.bonus_campaign_premier_authorization DROP CONSTRAINT bonus_campaign_premier_authorization_live_payment_enabled_check, DROP CONSTRAINT bonus_campaign_premier_authorization_owner_approved_check, DROP CONSTRAINT bonus_campaign_premier_authorization_scope_check;

UPDATE public.bonus_campaign_premier_authorization SET owner_approved=false,live_payment_enabled=false,scope='campaign_premier_production' WHERE singleton AND scope='campaign_premier_prelaunch' AND NOT live_payment_enabled;

ALTER TABLE public.bonus_campaign_premier_authorization ALTER COLUMN owner_approved SET DEFAULT false, ALTER COLUMN scope SET DEFAULT 'campaign_premier_production', ADD CONSTRAINT production_scope_only CHECK(scope='campaign_premier_production'), ADD CONSTRAINT production_live_owner_gate CHECK(NOT live_payment_enabled OR owner_approved);

CREATE TABLE public.bonus_campaign_live_runtime_controls(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),identity_enabled boolean NOT NULL DEFAULT false,billing_enabled boolean NOT NULL DEFAULT false,passport_enabled boolean NOT NULL DEFAULT false,private_enabled boolean NOT NULL DEFAULT false,CHECK(NOT billing_enabled OR identity_enabled),CHECK(NOT passport_enabled OR identity_enabled),CHECK(NOT private_enabled OR passport_enabled));

INSERT INTO public.bonus_campaign_live_runtime_controls(singleton) VALUES(true);

CREATE TABLE public.bonus_campaign_live_enrollments(member_id uuid PRIMARY KEY REFERENCES public.bonus_campaign_member_entitlements(id),verified_subject uuid UNIQUE NOT NULL,verified_at timestamptz NOT NULL DEFAULT now(),revoked_at timestamptz,CHECK(revoked_at IS NULL OR revoked_at>=verified_at));

CREATE TABLE public.bonus_campaign_live_memberships(member_id uuid PRIMARY KEY REFERENCES public.bonus_campaign_member_entitlements(id),attempt_id uuid NOT NULL UNIQUE,checkout_session_id text UNIQUE CHECK(checkout_session_id IS NULL OR checkout_session_id ~ '^cs_live_[A-Za-z0-9_]+$'),customer_id text UNIQUE CHECK(customer_id IS NULL OR customer_id ~ '^cus_[A-Za-z0-9]+$'),subscription_id text UNIQUE CHECK(subscription_id IS NULL OR subscription_id ~ '^sub_[A-Za-z0-9]+$'),state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','active','suspended','canceled')),risk_hold boolean NOT NULL DEFAULT false,paid_until timestamptz,last_event_created bigint NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now(),cancel_at_period_end boolean NOT NULL DEFAULT false,cancellation_period_end timestamptz,CHECK(state<>'active' OR (subscription_id IS NOT NULL AND customer_id IS NOT NULL AND paid_until IS NOT NULL)));

CREATE TABLE public.bonus_campaign_live_events(event_id text PRIMARY KEY CHECK(event_id ~ '^evt_[A-Za-z0-9]+$'),event_type text NOT NULL,member_id uuid REFERENCES public.bonus_campaign_member_entitlements(id),event_created bigint NOT NULL CHECK(event_created>0),outcome text NOT NULL CHECK(outcome IN ('applied','ignored','held')),livemode boolean NOT NULL DEFAULT true CHECK(livemode),recorded_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE public.bonus_campaign_live_financial_events(object_id text NOT NULL,kind text NOT NULL CHECK(kind IN ('invoice_paid','refund_total','dispute')),amount_cents bigint NOT NULL CHECK(amount_cents>=0),currency text NOT NULL CHECK(currency='usd'),member_id uuid NOT NULL REFERENCES public.bonus_campaign_member_entitlements(id),event_id text NOT NULL REFERENCES public.bonus_campaign_live_events(event_id),recorded_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(kind,object_id));

CREATE TABLE public.bonus_campaign_live_webhook_failures(event_id text PRIMARY KEY CHECK(event_id ~ '^evt_[A-Za-z0-9]+$'),stage text NOT NULL CHECK(stage IN ('account','price','database','mapping','provider','payload','ledger','unknown')),attempts bigint NOT NULL DEFAULT 1 CHECK(attempts>0),first_seen_at timestamptz NOT NULL DEFAULT now(),last_seen_at timestamptz NOT NULL DEFAULT now(),resolved_at timestamptz);

REVOKE ALL ON public.bonus_campaign_live_runtime_controls,public.bonus_campaign_live_enrollments,public.bonus_campaign_live_memberships,public.bonus_campaign_live_events,public.bonus_campaign_live_financial_events,public.bonus_campaign_live_webhook_failures FROM PUBLIC;

CREATE VIEW public.bonus_campaign_live_effective_members AS  SELECT m.id AS member_id,
    m.central_subject,
    l.subscriber_id,
        CASE
            WHEN p.state = 'active'::text AND NOT p.risk_hold AND p.paid_until > now() AND p.customer_id IS NOT NULL AND p.subscription_id IS NOT NULL THEN 'premium'::text
            ELSE 'free'::text
        END AS plan_code
   FROM bonus_campaign_member_entitlements m
     JOIN bonus_campaign_live_enrollments e ON e.member_id = m.id AND e.verified_subject::text = m.central_subject AND e.verified_at <= now() AND e.revoked_at IS NULL
     JOIN bonus_campaign_member_subscribers l ON l.member_id = m.id AND l.verified_at <= now() AND l.revoked_at IS NULL
     JOIN bonus_campaign_subscribers s ON s.id = l.subscriber_id AND s.status = 'confirmed'::text
     JOIN bonus_campaign_live_runtime_controls c ON c.singleton AND c.identity_enabled
     JOIN bonus_campaign_premier_authorization a ON a.singleton AND a.scope = 'campaign_premier_production'::text
     LEFT JOIN bonus_campaign_live_memberships p ON p.member_id = m.id;

REVOKE ALL ON public.bonus_campaign_live_effective_members FROM PUBLIC;

CREATE VIEW public.bonus_campaign_live_active_entitlements AS SELECT m.central_subject,f.feature_code FROM public.bonus_campaign_live_effective_members m JOIN public.bonus_campaign_plan_features f ON f.plan_code=m.plan_code JOIN public.bonus_campaign_membership_access_controls c ON c.singleton WHERE (f.feature_code NOT IN ('dating_opt_in','basic_matching','basic_messaging','bianca_expanded') OR c.cross_platform_enabled) AND (f.feature_code NOT IN ('amora_expanded','bianca_expanded') OR c.ai_entitlements_enabled);

REVOKE ALL ON public.bonus_campaign_live_active_entitlements FROM PUBLIC;

ALTER TABLE public.bonus_campaign_private_photos DROP CONSTRAINT bonus_campaign_private_photos_object_key_check, ADD CONSTRAINT bonus_campaign_private_photos_production_key CHECK(object_key ~ '^bonus-campaign-production/private/[0-9a-f-]{36}$');

CREATE OR REPLACE FUNCTION public.bonus_campaign_live_member_access(p_subject text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
 SELECT COALESCE((SELECT jsonb_build_object('available',true,'plan',m.plan_code,'features',COALESCE((SELECT jsonb_agg(e.feature_code ORDER BY e.feature_code) FROM public.bonus_campaign_live_active_entitlements e WHERE e.central_subject=m.central_subject),'[]'::jsonb),'datingProfileActivation',false,'sandboxOnly',false) FROM public.bonus_campaign_live_effective_members m WHERE m.central_subject=p_subject),jsonb_build_object('available',false,'plan',NULL,'features','[]'::jsonb,'datingProfileActivation',false,'sandboxOnly',false))
$function$;

CREATE OR REPLACE FUNCTION public.bonus_campaign_live_enroll(p_subject uuid, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE sid uuid; mid uuid; linked uuid;
BEGIN
 IF p_subject IS NULL OR p_email IS NULL OR length(btrim(p_email)) NOT BETWEEN 3 AND 254 OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_live_runtime_controls WHERE singleton AND identity_enabled) OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND scope='campaign_premier_production') THEN RETURN NULL; END IF;
 SELECT s.id INTO sid FROM public.bonus_campaign_subscribers s WHERE s.email=lower(btrim(p_email)) AND s.status='confirmed' FOR UPDATE;
 IF sid IS NULL THEN RETURN NULL; END IF;
 SELECT l.member_id INTO linked FROM public.bonus_campaign_member_subscribers l WHERE l.subscriber_id=sid;
 SELECT m.id INTO mid FROM public.bonus_campaign_member_entitlements m WHERE m.central_subject=p_subject::text FOR UPDATE;
 IF linked IS NOT NULL AND linked IS DISTINCT FROM mid THEN RETURN NULL; END IF;
 IF mid IS NOT NULL AND EXISTS(SELECT 1 FROM public.bonus_campaign_member_subscribers l WHERE l.member_id=mid AND (l.subscriber_id<>sid OR l.revoked_at IS NOT NULL)) THEN RETURN NULL; END IF;
 IF mid IS NULL THEN INSERT INTO public.bonus_campaign_member_entitlements(central_subject,plan_code) VALUES(p_subject::text,'free') ON CONFLICT(central_subject) DO NOTHING; SELECT m.id INTO mid FROM public.bonus_campaign_member_entitlements m WHERE m.central_subject=p_subject::text FOR UPDATE; END IF;
 IF mid IS NULL OR EXISTS(SELECT 1 FROM public.bonus_campaign_member_subscribers l WHERE l.member_id=mid AND (l.subscriber_id<>sid OR l.revoked_at IS NOT NULL)) THEN RETURN NULL; END IF;
 INSERT INTO public.bonus_campaign_member_subscribers(member_id,subscriber_id,verified_at) VALUES(mid,sid,now()) ON CONFLICT DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_member_subscribers l WHERE l.member_id=mid AND l.subscriber_id=sid AND l.revoked_at IS NULL) THEN RETURN NULL; END IF;
 INSERT INTO public.bonus_campaign_live_enrollments(member_id,verified_subject) VALUES(mid,p_subject) ON CONFLICT DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_live_enrollments e WHERE e.member_id=mid AND e.verified_subject=p_subject AND e.revoked_at IS NULL) THEN RETURN NULL; END IF;
 RETURN public.bonus_campaign_live_member_access(p_subject::text);
END $function$;

CREATE OR REPLACE FUNCTION public.bonus_campaign_live_enroll_with_consent(p_subject uuid, p_email text, p_first_name text, p_language text, p_consent_version text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE s public.bonus_campaign_subscribers%ROWTYPE; result jsonb;
BEGIN
 IF p_subject IS NULL OR p_email IS NULL OR p_first_name IS NULL OR p_language NOT IN ('en','es') OR p_consent_version IS DISTINCT FROM '2027-weekly-v1'
 OR length(btrim(p_email)) NOT BETWEEN 3 AND 254 OR btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
 OR length(btrim(p_first_name)) NOT BETWEEN 1 AND 80
 OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_live_runtime_controls WHERE singleton AND identity_enabled)
 OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_controls WHERE singleton AND NOT outbound_enabled AND NOT public_release_enabled AND NOT subscriber_access_enabled)
 OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND scope='campaign_premier_production')
 THEN RETURN NULL; END IF;
 INSERT INTO public.bonus_campaign_subscribers(email,first_name,language,status,consent_version,consent_at,confirmed_at)
 VALUES(lower(btrim(p_email)),btrim(p_first_name),p_language,'confirmed',p_consent_version,now(),now()) ON CONFLICT(email) DO NOTHING;
 SELECT * INTO s FROM public.bonus_campaign_subscribers WHERE email=lower(btrim(p_email)) FOR UPDATE;
 IF NOT FOUND OR s.status='unsubscribed' THEN RETURN NULL; END IF;
 IF s.status='pending' THEN
 UPDATE public.bonus_campaign_subscribers SET status='confirmed',consent_version=p_consent_version,consent_at=now(),confirmed_at=now(),confirmation_token_hash=NULL,confirmation_expires_at=NULL WHERE id=s.id;
 END IF;
 result:=public.bonus_campaign_live_enroll(p_subject,p_email);
 IF result IS NULL OR result->>'available' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Sandbox enrollment rejected' USING ERRCODE='28000'; END IF;
 RETURN result;
END $function$;

CREATE OR REPLACE FUNCTION public.bonus_campaign_live_passport_operation(p_subject text, p_track text, p_action text, p_week integer, p_experienced_on date, p_notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE sid uuid; pid uuid; archived timestamptz; released_at timestamptz; records jsonb; weeks jsonb;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR p_track NOT IN ('couples','solo') OR p_action NOT IN ('status','record') THEN RETURN NULL; END IF;
 SELECT m.subscriber_id INTO sid FROM public.bonus_campaign_live_effective_members m JOIN public.bonus_campaign_live_runtime_controls c ON c.singleton AND c.passport_enabled WHERE m.central_subject=p_subject AND EXISTS(SELECT 1 FROM public.bonus_campaign_live_active_entitlements e WHERE e.central_subject=m.central_subject AND e.feature_code='basic_passport');
 IF sid IS NULL THEN RETURN NULL; END IF;
 IF p_action='record' THEN
  IF p_week IS NULL OR p_week NOT BETWEEN 1 AND 52 OR p_notes IS NULL OR length(trim(p_notes)) NOT BETWEEN 1 AND 4000 OR p_experienced_on IS NULL OR p_experienced_on NOT BETWEEN DATE '2027-01-04' AND DATE '2028-01-02' OR p_experienced_on>(now() AT TIME ZONE 'America/Chicago')::date THEN RETURN NULL; END IF;
  SELECT d.published_at INTO released_at FROM public.bonus_campaign_paired_public d WHERE d.week=p_week AND d.published_at<=now();
  IF released_at IS NULL OR p_experienced_on<(released_at AT TIME ZONE 'America/Chicago')::date THEN RETURN NULL; END IF;
 END IF;
 IF p_track='couples' THEN
  IF p_action='record' THEN INSERT INTO public.bonus_campaign_passports(subscriber_id) VALUES(sid) ON CONFLICT(subscriber_id) DO NOTHING; END IF;
  SELECT p.id,p.archived_at INTO pid,archived FROM public.bonus_campaign_passports p WHERE p.subscriber_id=sid;
  IF archived IS NOT NULL THEN RETURN NULL; END IF;
  IF p_action='record' THEN
   IF pid IS NULL THEN RETURN NULL; END IF;
   INSERT INTO public.bonus_campaign_experiences AS e(passport_id,week,experienced_on,notes) VALUES(pid,p_week,p_experienced_on,trim(p_notes)) ON CONFLICT(passport_id,week) DO UPDATE SET experienced_on=excluded.experienced_on,notes=excluded.notes WHERE e.archived_at IS NULL;
   IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('week',e.week,'experiencedOn',e.experienced_on,'notes',e.notes) ORDER BY e.week),'[]'::jsonb) INTO records FROM public.bonus_campaign_experiences e WHERE e.passport_id=pid AND e.archived_at IS NULL;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('week',d.week,'title',d.title) ORDER BY d.week),'[]'::jsonb) INTO weeks FROM public.bonus_campaign_paired_public d WHERE d.published_at<=now();
 ELSE
  IF p_action='record' THEN INSERT INTO public.bonus_campaign_solo_passports(subscriber_id) VALUES(sid) ON CONFLICT(subscriber_id) DO NOTHING; END IF;
  SELECT p.id,p.archived_at INTO pid,archived FROM public.bonus_campaign_solo_passports p WHERE p.subscriber_id=sid;
  IF archived IS NOT NULL THEN RETURN NULL; END IF;
  IF p_action='record' THEN
   IF pid IS NULL THEN RETURN NULL; END IF;
   INSERT INTO public.bonus_campaign_solo_experiences AS e(passport_id,week,experienced_on,notes) VALUES(pid,p_week,p_experienced_on,trim(p_notes)) ON CONFLICT(passport_id,week) DO UPDATE SET experienced_on=excluded.experienced_on,notes=excluded.notes WHERE e.archived_at IS NULL;
   IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('week',e.week,'experiencedOn',e.experienced_on,'notes',e.notes) ORDER BY e.week),'[]'::jsonb) INTO records FROM public.bonus_campaign_solo_experiences e WHERE e.passport_id=pid AND e.archived_at IS NULL;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('week',d.week,'title',d.solo_title) ORDER BY d.week),'[]'::jsonb) INTO weeks FROM public.bonus_campaign_paired_public d WHERE d.published_at<=now();
 END IF;
 RETURN jsonb_build_object('completedWeeks',jsonb_array_length(records),'entries',records,'availableWeeks',weeks);
END $function$;

CREATE OR REPLACE FUNCTION public.bonus_campaign_live_private_operation(p_subject text, p_track text, p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE sid uuid; pid uuid; eid uuid; photo_id uuid; media public.bonus_campaign_private_photos%ROWTYPE; entry_id uuid; can_read boolean; can_upload boolean; obj text; w integer; d date; result jsonb;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR p_track NOT IN ('couples','solo') OR p_action NOT IN ('journal_list','journal_create','photo_list','photo_read','photo_reserve','photo_finish') OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN NULL; END IF;
 SELECT m.subscriber_id INTO sid FROM public.bonus_campaign_live_effective_members m JOIN public.bonus_campaign_live_runtime_controls c ON c.singleton AND c.passport_enabled AND c.private_enabled WHERE m.central_subject=p_subject AND EXISTS(SELECT 1 FROM public.bonus_campaign_live_active_entitlements e WHERE e.central_subject=m.central_subject AND e.feature_code='basic_passport');
 IF sid IS NULL THEN RETURN NULL; END IF;
 SELECT private_enabled,private_enabled INTO can_read,can_upload FROM public.bonus_campaign_live_runtime_controls WHERE singleton;
 IF p_action IN ('journal_list','journal_create','photo_list','photo_read') AND can_read IS DISTINCT FROM true THEN RETURN NULL; END IF;
 IF p_action IN ('photo_reserve','photo_finish') AND can_upload IS DISTINCT FROM true THEN RETURN NULL; END IF;
 IF p_action LIKE 'journal_%' AND NOT EXISTS(SELECT 1 FROM public.bonus_campaign_live_active_entitlements e WHERE e.central_subject=p_subject AND e.feature_code='advanced_journal') THEN RETURN NULL; END IF;
 IF p_action='journal_create' THEN
  IF p_payload->>'entryDate' IS NULL OR p_payload->>'heading' IS NULL OR p_payload->>'body' IS NULL OR length(trim(p_payload->>'heading')) NOT BETWEEN 1 AND 160 OR length(trim(p_payload->>'body')) NOT BETWEEN 1 AND 10000 THEN RETURN NULL; END IF;
  d=(p_payload->>'entryDate')::date; IF d>(now() AT TIME ZONE 'America/Chicago')::date THEN RETURN NULL; END IF;
  IF p_track='couples' THEN INSERT INTO public.bonus_campaign_passports(subscriber_id) VALUES(sid) ON CONFLICT(subscriber_id) DO NOTHING;
  ELSE INSERT INTO public.bonus_campaign_solo_passports(subscriber_id) VALUES(sid) ON CONFLICT(subscriber_id) DO NOTHING; END IF;
 END IF;
 IF p_track='couples' THEN SELECT id INTO pid FROM public.bonus_campaign_passports WHERE subscriber_id=sid AND archived_at IS NULL;
 ELSE SELECT id INTO pid FROM public.bonus_campaign_solo_passports WHERE subscriber_id=sid AND archived_at IS NULL; END IF;
 IF pid IS NULL THEN IF p_action='journal_list' OR p_action='photo_list' THEN RETURN jsonb_build_object('entries','[]'::jsonb); ELSE RETURN NULL; END IF; END IF;
 IF p_action='journal_list' THEN
  SELECT COALESCE(jsonb_agg(to_jsonb(q) ORDER BY q."entryDate" DESC,q.id),'[]'::jsonb) INTO result FROM (SELECT j.id,j.entry_date AS "entryDate",j.heading,j.body FROM public.bonus_campaign_private_journal j WHERE j.archived_at IS NULL AND ((p_track='couples' AND j.couples_passport_id=pid) OR (p_track='solo' AND j.solo_passport_id=pid)) ORDER BY j.entry_date DESC,j.id LIMIT 100) q;
  RETURN jsonb_build_object('entries',result);
 ELSIF p_action='journal_create' THEN
  INSERT INTO public.bonus_campaign_private_journal(couples_passport_id,solo_passport_id,entry_date,heading,body) VALUES(CASE WHEN p_track='couples' THEN pid END,CASE WHEN p_track='solo' THEN pid END,d,trim(p_payload->>'heading'),trim(p_payload->>'body')) RETURNING id INTO entry_id;
  RETURN jsonb_build_object('id',entry_id);
 ELSIF p_action='photo_reserve' THEN
  IF p_payload->>'week' IS NULL OR p_payload->>'id' IS NULL OR p_payload->>'mediaType' IS NULL OR p_payload->>'bytes' IS NULL OR p_payload->>'sha256' IS NULL THEN RETURN NULL; END IF;
  w=(p_payload->>'week')::integer; photo_id=(p_payload->>'id')::uuid;
  IF w NOT BETWEEN 1 AND 52 OR p_payload->>'mediaType' NOT IN ('image/jpeg','image/png','image/webp') OR (p_payload->>'bytes')::integer NOT BETWEEN 1 AND 10485760 OR p_payload->>'sha256' !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
  IF p_track='couples' THEN SELECT e.id INTO eid FROM public.bonus_campaign_experiences e JOIN public.bonus_campaign_paired_public d USING(week) WHERE e.passport_id=pid AND e.week=w AND e.archived_at IS NULL AND d.published_at<=now();
  ELSE SELECT e.id INTO eid FROM public.bonus_campaign_solo_experiences e JOIN public.bonus_campaign_paired_public d USING(week) WHERE e.passport_id=pid AND e.week=w AND e.archived_at IS NULL AND d.published_at<=now(); END IF;
  IF eid IS NULL THEN RETURN NULL; END IF;
  obj='bonus-campaign-production/private/'||photo_id::text;
  INSERT INTO public.bonus_campaign_private_photos(id,couples_experience_id,solo_experience_id,object_key,media_type,bytes,sha256) VALUES(photo_id,CASE WHEN p_track='couples' THEN eid END,CASE WHEN p_track='solo' THEN eid END,obj,p_payload->>'mediaType',(p_payload->>'bytes')::integer,p_payload->>'sha256');
  RETURN jsonb_build_object('id',photo_id,'objectKey',obj);
 ELSIF p_action='photo_list' THEN
  SELECT COALESCE(jsonb_agg(to_jsonb(q) ORDER BY q."createdAt" DESC,q.id),'[]'::jsonb) INTO result FROM (SELECT p.id,COALESCE(ce.week,se.week) AS week,p.media_type AS "mediaType",p.bytes,p.created_at AS "createdAt" FROM public.bonus_campaign_private_photos p LEFT JOIN public.bonus_campaign_experiences ce ON ce.id=p.couples_experience_id LEFT JOIN public.bonus_campaign_solo_experiences se ON se.id=p.solo_experience_id JOIN public.bonus_campaign_paired_public d ON d.week=COALESCE(ce.week,se.week) AND d.published_at<=now() WHERE p.archived_at IS NULL AND p.storage_state='stored' AND ((p_track='couples' AND ce.passport_id=pid AND ce.archived_at IS NULL) OR (p_track='solo' AND se.passport_id=pid AND se.archived_at IS NULL)) ORDER BY p.created_at DESC,p.id LIMIT 200) q;
  RETURN jsonb_build_object('entries',result);
 ELSE
  IF p_payload->>'id' IS NULL THEN RETURN NULL; END IF;
  photo_id=(p_payload->>'id')::uuid;
  SELECT p.* INTO media FROM public.bonus_campaign_private_photos p LEFT JOIN public.bonus_campaign_experiences ce ON ce.id=p.couples_experience_id LEFT JOIN public.bonus_campaign_solo_experiences se ON se.id=p.solo_experience_id JOIN public.bonus_campaign_paired_public d ON d.week=COALESCE(ce.week,se.week) AND d.published_at<=now() WHERE p.id=photo_id AND p.archived_at IS NULL AND ((p_track='couples' AND ce.passport_id=pid AND ce.archived_at IS NULL) OR (p_track='solo' AND se.passport_id=pid AND se.archived_at IS NULL));
  IF media.id IS NULL THEN RETURN NULL; END IF;
  IF p_action='photo_read' THEN
   IF media.storage_state<>'stored' THEN RETURN NULL; END IF;
   RETURN jsonb_build_object('id',media.id,'objectKey',media.object_key,'mediaType',media.media_type,'bytes',media.bytes,'sha256',media.sha256);
  END IF;
  IF p_payload->>'state' NOT IN ('stored','failed') OR p_payload->>'state' IS NULL OR media.storage_state<>'pending' THEN RETURN NULL; END IF;
  UPDATE public.bonus_campaign_private_photos SET storage_state=p_payload->>'state' WHERE id=media.id AND storage_state='pending' AND archived_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('id',media.id,'state',p_payload->>'state');
 END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.bonus_campaign_live_member(p_subject text, p_action text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE mid uuid; row public.bonus_campaign_live_memberships%ROWTYPE;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_action NOT IN ('status','reserve','attach','retry_expired','schedule_cancel') OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND scope='campaign_premier_production') THEN RETURN NULL; END IF;
 SELECT m.member_id INTO mid FROM public.bonus_campaign_live_effective_members m JOIN public.bonus_campaign_live_runtime_controls c ON c.singleton AND c.billing_enabled WHERE m.central_subject=p_subject;
 IF mid IS NULL THEN RETURN NULL; END IF;
 IF p_action IN ('reserve','retry_expired','attach') AND NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND scope='campaign_premier_production' AND owner_approved AND live_payment_enabled) THEN RETURN NULL; END IF;
 IF p_action='reserve' THEN
  INSERT INTO public.bonus_campaign_live_memberships(member_id,attempt_id) VALUES(mid,(p_payload->>'attemptId')::uuid) ON CONFLICT(member_id) DO NOTHING;
 ELSIF p_action='retry_expired' THEN
  IF p_payload->>'expiredSessionId' IS NULL OR p_payload->>'expiredSessionId' !~ '^cs_live_[A-Za-z0-9_]+$' OR p_payload->>'attemptId' IS NULL THEN RETURN NULL; END IF;
  UPDATE public.bonus_campaign_live_memberships SET attempt_id=(p_payload->>'attemptId')::uuid,checkout_session_id=NULL,updated_at=now()
   WHERE member_id=mid AND state='pending' AND NOT risk_hold AND customer_id IS NULL AND subscription_id IS NULL AND paid_until IS NULL AND checkout_session_id=p_payload->>'expiredSessionId';
  IF NOT FOUND THEN RETURN NULL; END IF;
 ELSIF p_action='schedule_cancel' THEN
  IF p_payload->>'subscriptionId' IS NULL OR p_payload->>'customerId' IS NULL OR p_payload->>'cancelAtPeriodEnd' IS DISTINCT FROM 'true' OR p_payload->>'periodEnd' IS NULL OR p_payload->>'periodEnd' !~ '^[0-9]{1,12}$' THEN RETURN NULL; END IF;
  UPDATE public.bonus_campaign_live_memberships SET cancel_at_period_end=true, cancellation_period_end=to_timestamp((p_payload->>'periodEnd')::bigint),updated_at=now()
   WHERE member_id=mid AND subscription_id=p_payload->>'subscriptionId' AND customer_id=p_payload->>'customerId' AND state IN ('active','suspended') AND to_timestamp((p_payload->>'periodEnd')::bigint)>now();
  IF NOT FOUND THEN RETURN NULL; END IF;
 ELSIF p_action='attach' THEN
  UPDATE public.bonus_campaign_live_memberships SET checkout_session_id=p_payload->>'sessionId',updated_at=now() WHERE member_id=mid AND attempt_id=(p_payload->>'attemptId')::uuid AND (checkout_session_id IS NULL OR checkout_session_id=p_payload->>'sessionId') AND state='pending';
  IF NOT FOUND THEN RETURN NULL; END IF;
 END IF;
 SELECT * INTO row FROM public.bonus_campaign_live_memberships WHERE member_id=mid;
 IF row.member_id IS NULL THEN RETURN jsonb_build_object('state','none','livePremier',false); END IF;
 RETURN jsonb_build_object('state',row.state,'attemptId',row.attempt_id,'sessionId',row.checkout_session_id,'customerId',row.customer_id,'subscriptionId',row.subscription_id,'livePremier',row.state='active' AND NOT row.risk_hold AND row.paid_until>now(),'paidUntil',row.paid_until,'cancelAtPeriodEnd',row.cancel_at_period_end,'cancellationPeriodEnd',row.cancellation_period_end);
END $function$;

CREATE OR REPLACE FUNCTION public.bonus_campaign_live_apply_event(p_event_id text, p_type text, p_created bigint, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE row public.bonus_campaign_live_memberships%ROWTYPE; mid uuid; next_state text; hold boolean; expiry timestamptz; outc text;
BEGIN
 IF p_event_id IS NULL OR p_event_id !~ '^evt_[A-Za-z0-9]+$' OR p_created IS NULL OR p_created<=0 OR p_created>extract(epoch from now())::bigint+300 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_payload->>'livemode' IS DISTINCT FROM 'true' OR p_type NOT IN ('checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed','charge.refunded','charge.dispute.created','radar.early_fraud_warning.created') THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM public.bonus_campaign_live_events WHERE event_id=p_event_id) THEN RETURN jsonb_build_object('outcome','duplicate'); END IF;
 IF p_payload->>'sessionId' IS NOT NULL THEN
  SELECT * INTO row FROM public.bonus_campaign_live_memberships WHERE checkout_session_id=p_payload->>'sessionId' FOR UPDATE;
 ELSIF p_payload->>'subscriptionId' IS NOT NULL THEN
  SELECT * INTO row FROM public.bonus_campaign_live_memberships WHERE subscription_id=p_payload->>'subscriptionId' FOR UPDATE;
 ELSIF p_payload->>'customerId' IS NOT NULL AND p_type IN ('charge.refunded','charge.dispute.created','radar.early_fraud_warning.created') THEN
  SELECT * INTO row FROM public.bonus_campaign_live_memberships WHERE customer_id=p_payload->>'customerId' FOR UPDATE;
 END IF;
 IF row.member_id IS NULL THEN RETURN jsonb_build_object('outcome','unmapped'); END IF;
 mid=row.member_id;
 IF EXISTS(SELECT 1 FROM public.bonus_campaign_live_events WHERE event_id=p_event_id) THEN RETURN jsonb_build_object('outcome','duplicate'); END IF;
 IF (row.customer_id IS NOT NULL AND row.customer_id IS DISTINCT FROM p_payload->>'customerId') OR (row.subscription_id IS NOT NULL AND p_payload->>'subscriptionId' IS NOT NULL AND row.subscription_id IS DISTINCT FROM p_payload->>'subscriptionId') THEN RETURN NULL; END IF;
 IF p_type IN ('charge.refunded','charge.dispute.created','radar.early_fraud_warning.created') THEN
  UPDATE public.bonus_campaign_live_memberships SET state='suspended',risk_hold=true,updated_at=now(),last_event_created=greatest(last_event_created,p_created) WHERE member_id=mid;
  outc='held';
 ELSIF p_created<row.last_event_created THEN outc='ignored';
 ELSE
  IF p_payload->>'customerId' IS NULL OR p_payload->>'subscriptionId' IS NULL OR p_payload->>'state' IS NULL OR p_payload->>'state' NOT IN ('active','suspended','canceled') THEN RETURN NULL; END IF;
  next_state=p_payload->>'state';hold=row.risk_hold;
  expiry=CASE WHEN p_payload->>'paidUntil' IS NOT NULL THEN to_timestamp((p_payload->>'paidUntil')::bigint) ELSE NULL END;
  IF hold AND next_state='active' THEN next_state='suspended'; END IF;
  IF next_state='active' AND (expiry IS NULL OR expiry<=now()) THEN next_state='suspended'; END IF;
  UPDATE public.bonus_campaign_live_memberships SET customer_id=p_payload->>'customerId',subscription_id=p_payload->>'subscriptionId',state=next_state,paid_until=expiry,cancel_at_period_end=CASE WHEN next_state='canceled' THEN false WHEN p_payload->>'cancelAtPeriodEnd'='true' THEN true ELSE cancel_at_period_end END,cancellation_period_end=CASE WHEN next_state='canceled' THEN NULL WHEN p_payload->>'cancelAtPeriodEnd'='true' AND p_payload->>'periodEnd' ~ '^[0-9]{1,12}$' THEN to_timestamp((p_payload->>'periodEnd')::bigint) ELSE cancellation_period_end END,last_event_created=p_created,updated_at=now() WHERE member_id=mid;
  outc=CASE WHEN hold THEN 'held' ELSE 'applied' END;
 END IF;
 INSERT INTO public.bonus_campaign_live_events(event_id,event_type,member_id,event_created,outcome) VALUES(p_event_id,p_type,mid,p_created,outc);
 IF p_payload->>'financialKind' IN ('invoice_paid','refund_total','dispute') AND p_payload->>'financialObjectId' ~ '^(in|ch|dp)_[A-Za-z0-9]+
END $function$
 AND p_payload->>'financialAmountCents' ~ '^[0-9]{1,12}
END $function$
 AND p_payload->>'financialCurrency'='usd' THEN
 INSERT INTO public.bonus_campaign_live_financial_events(object_id,kind,amount_cents,currency,member_id,event_id) VALUES(p_payload->>'financialObjectId',p_payload->>'financialKind',(p_payload->>'financialAmountCents')::bigint,'usd',mid,p_event_id)
 ON CONFLICT(kind,object_id) DO UPDATE SET amount_cents=greatest(bonus_campaign_live_financial_events.amount_cents,excluded.amount_cents) WHERE bonus_campaign_live_financial_events.member_id=excluded.member_id;
 END IF;
 UPDATE public.bonus_campaign_live_webhook_failures SET resolved_at=now() WHERE event_id=p_event_id AND resolved_at IS NULL;
 RETURN jsonb_build_object('outcome',outc);
END $function$;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_member_access(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_member_access(text) TO bonus_campaign_member_lookup;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_enroll(uuid,text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_enroll(uuid,text) TO bonus_campaign_member_lookup;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_enroll_with_consent(uuid,text,text,text,text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_enroll_with_consent(uuid,text,text,text,text) TO bonus_campaign_member_lookup;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_passport_operation(text,text,text,integer,date,text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_passport_operation(text,text,text,integer,date,text) TO bonus_campaign_passport_gateway;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_private_operation(text,text,text,jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_private_operation(text,text,text,jsonb) TO bonus_campaign_private_gateway;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_member(text,text,jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_member(text,text,jsonb) TO bonus_campaign_billing_gateway;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_apply_event(text,text,bigint,jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_apply_event(text,text,bigint,jsonb) TO bonus_campaign_billing_gateway;

CREATE FUNCTION public.bonus_campaign_live_record_webhook_failure(p_event text,p_stage text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$ BEGIN IF p_event !~ '^evt_[A-Za-z0-9]+$' OR p_stage NOT IN ('account','price','database','mapping','provider','payload','ledger','unknown') THEN RETURN; END IF; INSERT INTO public.bonus_campaign_live_webhook_failures(event_id,stage) VALUES(p_event,p_stage) ON CONFLICT(event_id) DO UPDATE SET stage=excluded.stage,attempts=bonus_campaign_live_webhook_failures.attempts+1,last_seen_at=now(),resolved_at=NULL; END $fn$;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_record_webhook_failure(text,text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_record_webhook_failure(text,text) TO bonus_campaign_billing_gateway;

CREATE FUNCTION public.bonus_campaign_live_billing_report(p_actor text,p_device text,p_session text,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$ DECLARE result jsonb; BEGIN IF p_actor IS NULL OR length(trim(p_actor)) NOT BETWEEN 1 AND 255 OR p_device IS NULL OR length(trim(p_device)) NOT BETWEEN 1 AND 255 OR p_session IS NULL OR length(trim(p_session)) NOT BETWEEN 1 AND 255 OR p_request IS NULL THEN RETURN NULL; END IF; IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND scope='campaign_premier_production') THEN RETURN NULL; END IF; INSERT INTO public.bonus_campaign_billing_report_audit(request_id,actor_subject,device_ref,session_ref) VALUES(p_request,p_actor,p_device,p_session) ON CONFLICT(request_id) DO NOTHING; IF NOT FOUND THEN RETURN NULL; END IF; SELECT jsonb_build_object('environment','production','excludedFromLive',false,'currency','USD','monthlyPriceCents',599,'activeMemberships',count(*) FILTER(WHERE state='active' AND NOT risk_hold AND paid_until>now()),'pendingMemberships',count(*) FILTER(WHERE state='pending'),'suspendedMemberships',count(*) FILTER(WHERE state='suspended'),'canceledMemberships',count(*) FILTER(WHERE state='canceled'),'cancelAtPeriodEnd',count(*) FILTER(WHERE cancel_at_period_end AND state='active'),'riskHolds',count(*) FILTER(WHERE risk_hold),'estimatedMrrCents',599*count(*) FILTER(WHERE state='active' AND NOT risk_hold AND paid_until>now() AND NOT cancel_at_period_end)) INTO result FROM public.bonus_campaign_live_memberships; RETURN result || (SELECT jsonb_build_object('recordedEvents',count(*),'invoicePaidEvents',count(*) FILTER(WHERE event_type='invoice.paid'),'invoiceFailedEvents',count(*) FILTER(WHERE event_type='invoice.payment_failed'),'refundEvents',count(*) FILTER(WHERE event_type='charge.refunded'),'disputeEvents',count(*) FILTER(WHERE event_type='charge.dispute.created'),'fraudWarningEvents',count(*) FILTER(WHERE event_type='radar.early_fraud_warning.created'),'heldEvents',count(*) FILTER(WHERE outcome='held'),'ignoredEvents',count(*) FILTER(WHERE outcome='ignored')) FROM public.bonus_campaign_live_events WHERE livemode) || (SELECT jsonb_build_object('paidCents',coalesce(sum(amount_cents) FILTER(WHERE kind='invoice_paid'),0),'refundCents',coalesce(sum(amount_cents) FILTER(WHERE kind='refund_total'),0),'disputeCents',coalesce(sum(amount_cents) FILTER(WHERE kind='dispute'),0)) FROM public.bonus_campaign_live_financial_events) || (SELECT jsonb_build_object('webhookFailureCount',count(*) FILTER(WHERE resolved_at IS NULL),'webhookFailureTrackingAvailable',true) FROM public.bonus_campaign_live_webhook_failures); END $fn$;

REVOKE ALL ON FUNCTION public.bonus_campaign_live_billing_report(text,text,text,uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_live_billing_report(text,text,text,uuid) TO bonus_campaign_admin_gateway;
COMMIT;
