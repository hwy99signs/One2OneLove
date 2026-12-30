-- Isolated prelaunch only; existing public, outbound, AI and cross-platform locks untouched.
-- Sandbox features require an explicit verified enrollment and a verified paid ledger; all runtime switches default false.
BEGIN;
CREATE TABLE public.bonus_campaign_sandbox_runtime_controls(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),identity_enabled boolean NOT NULL DEFAULT false,billing_enabled boolean NOT NULL DEFAULT false,passport_enabled boolean NOT NULL DEFAULT false,private_enabled boolean NOT NULL DEFAULT false,live_payments_enabled boolean NOT NULL DEFAULT false CHECK(NOT live_payments_enabled),CHECK(NOT billing_enabled OR identity_enabled),CHECK(NOT passport_enabled OR identity_enabled),CHECK(NOT private_enabled OR passport_enabled));

INSERT INTO public.bonus_campaign_sandbox_runtime_controls(singleton) VALUES(true);

CREATE TABLE public.bonus_campaign_sandbox_enrollments(member_id uuid PRIMARY KEY REFERENCES public.bonus_campaign_member_entitlements(id),verified_subject uuid UNIQUE NOT NULL,verified_at timestamptz NOT NULL DEFAULT now(),revoked_at timestamptz,CHECK(revoked_at IS NULL OR revoked_at>=verified_at));

REVOKE ALL ON public.bonus_campaign_sandbox_runtime_controls,public.bonus_campaign_sandbox_enrollments FROM PUBLIC;

CREATE VIEW public.bonus_campaign_sandbox_effective_members AS
SELECT m.id AS member_id,m.central_subject,l.subscriber_id,
 CASE WHEN c.billing_enabled AND p.state='active' AND NOT p.risk_hold AND p.paid_until>now() AND p.customer_id IS NOT NULL AND p.subscription_id IS NOT NULL THEN 'premium'::text ELSE 'free'::text END AS plan_code
FROM public.bonus_campaign_member_entitlements m
JOIN public.bonus_campaign_sandbox_enrollments e ON e.member_id=m.id AND e.verified_subject::text=m.central_subject AND e.verified_at<=now() AND e.revoked_at IS NULL
JOIN public.bonus_campaign_member_subscribers l ON l.member_id=m.id AND l.verified_at<=now() AND l.revoked_at IS NULL
JOIN public.bonus_campaign_subscribers s ON s.id=l.subscriber_id AND s.status='confirmed'
JOIN public.bonus_campaign_sandbox_runtime_controls c ON c.singleton AND c.identity_enabled AND NOT c.live_payments_enabled
JOIN public.bonus_campaign_premier_authorization a ON a.singleton AND a.owner_approved AND NOT a.live_payment_enabled
LEFT JOIN public.bonus_campaign_sandbox_memberships p ON p.member_id=m.id;

REVOKE ALL ON public.bonus_campaign_sandbox_effective_members FROM PUBLIC;

CREATE OR REPLACE VIEW public.bonus_campaign_active_entitlements AS
SELECT m.central_subject,f.feature_code FROM public.bonus_campaign_sandbox_effective_members m JOIN public.bonus_campaign_plan_features f ON f.plan_code=m.plan_code JOIN public.bonus_campaign_membership_access_controls c ON c.singleton
WHERE (f.feature_code NOT IN ('dating_opt_in','basic_matching','basic_messaging','bianca_expanded') OR c.cross_platform_enabled) AND (f.feature_code NOT IN ('amora_expanded','bianca_expanded') OR c.ai_entitlements_enabled);

CREATE OR REPLACE FUNCTION public.bonus_campaign_member_access(p_subject text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
 SELECT COALESCE((SELECT jsonb_build_object('available',true,'plan',m.plan_code,'features',COALESCE((SELECT jsonb_agg(e.feature_code ORDER BY e.feature_code) FROM public.bonus_campaign_active_entitlements e WHERE e.central_subject=m.central_subject),'[]'::jsonb),'datingProfileActivation',false,'sandboxOnly',true) FROM public.bonus_campaign_sandbox_effective_members m WHERE m.central_subject=p_subject),jsonb_build_object('available',false,'plan',NULL,'features','[]'::jsonb,'datingProfileActivation',false,'sandboxOnly',true))
$fn$;

CREATE OR REPLACE FUNCTION public.bonus_campaign_sandbox_enroll(p_subject uuid,p_email text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE sid uuid; mid uuid; linked uuid;
BEGIN
 IF p_subject IS NULL OR p_email IS NULL OR length(btrim(p_email)) NOT BETWEEN 3 AND 254 OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_sandbox_runtime_controls WHERE singleton AND identity_enabled AND NOT live_payments_enabled) OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND owner_approved AND NOT live_payment_enabled) THEN RETURN NULL; END IF;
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
 INSERT INTO public.bonus_campaign_sandbox_enrollments(member_id,verified_subject) VALUES(mid,p_subject) ON CONFLICT DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM public.bonus_campaign_sandbox_enrollments e WHERE e.member_id=mid AND e.verified_subject=p_subject AND e.revoked_at IS NULL) THEN RETURN NULL; END IF;
 RETURN public.bonus_campaign_member_access(p_subject::text);
END $fn$;

REVOKE ALL ON FUNCTION public.bonus_campaign_sandbox_enroll(uuid,text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_sandbox_enroll(uuid,text) TO bonus_campaign_member_lookup;

CREATE OR REPLACE FUNCTION public.bonus_campaign_passport_operation(p_subject text, p_track text, p_action text, p_week integer, p_experienced_on date, p_notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE sid uuid; pid uuid; archived timestamptz; released_at timestamptz; records jsonb; weeks jsonb;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR p_track NOT IN ('couples','solo') OR p_action NOT IN ('status','record') THEN RETURN NULL; END IF;
 SELECT m.subscriber_id INTO sid FROM public.bonus_campaign_sandbox_effective_members m JOIN public.bonus_campaign_sandbox_runtime_controls c ON c.singleton AND c.passport_enabled WHERE m.central_subject=p_subject AND EXISTS(SELECT 1 FROM public.bonus_campaign_active_entitlements e WHERE e.central_subject=m.central_subject AND e.feature_code='basic_passport');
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

CREATE OR REPLACE FUNCTION public.bonus_campaign_private_operation(p_subject text, p_track text, p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE sid uuid; pid uuid; eid uuid; photo_id uuid; media public.bonus_campaign_private_photos%ROWTYPE; entry_id uuid; can_read boolean; can_upload boolean; obj text; w integer; d date; result jsonb;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR p_track NOT IN ('couples','solo') OR p_action NOT IN ('journal_list','journal_create','photo_list','photo_read','photo_reserve','photo_finish') OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN NULL; END IF;
 SELECT m.subscriber_id INTO sid FROM public.bonus_campaign_sandbox_effective_members m JOIN public.bonus_campaign_sandbox_runtime_controls c ON c.singleton AND c.passport_enabled AND c.private_enabled WHERE m.central_subject=p_subject AND EXISTS(SELECT 1 FROM public.bonus_campaign_active_entitlements e WHERE e.central_subject=m.central_subject AND e.feature_code='basic_passport');
 IF sid IS NULL THEN RETURN NULL; END IF;
 SELECT private_enabled,private_enabled INTO can_read,can_upload FROM public.bonus_campaign_sandbox_runtime_controls WHERE singleton AND NOT live_payments_enabled;
 IF p_action IN ('journal_list','journal_create','photo_list','photo_read') AND can_read IS DISTINCT FROM true THEN RETURN NULL; END IF;
 IF p_action IN ('photo_reserve','photo_finish') AND can_upload IS DISTINCT FROM true THEN RETURN NULL; END IF;
 IF p_action LIKE 'journal_%' AND NOT EXISTS(SELECT 1 FROM public.bonus_campaign_active_entitlements e WHERE e.central_subject=p_subject AND e.feature_code='advanced_journal') THEN RETURN NULL; END IF;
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
  obj='bonus-campaign-prelaunch/private/'||photo_id::text;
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

CREATE OR REPLACE FUNCTION public.bonus_campaign_sandbox_member(p_subject text, p_action text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE mid uuid; row public.bonus_campaign_sandbox_memberships%ROWTYPE;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_action NOT IN ('status','reserve','attach','retry_expired') OR NOT EXISTS(SELECT 1 FROM public.bonus_campaign_premier_authorization WHERE singleton AND owner_approved AND NOT live_payment_enabled) THEN RETURN NULL; END IF;
 SELECT m.member_id INTO mid FROM public.bonus_campaign_sandbox_effective_members m JOIN public.bonus_campaign_sandbox_runtime_controls c ON c.singleton AND c.billing_enabled WHERE m.central_subject=p_subject;
 IF mid IS NULL THEN RETURN NULL; END IF;
 IF p_action='reserve' THEN
  INSERT INTO public.bonus_campaign_sandbox_memberships(member_id,attempt_id) VALUES(mid,(p_payload->>'attemptId')::uuid) ON CONFLICT(member_id) DO NOTHING;
 ELSIF p_action='retry_expired' THEN
  IF p_payload->>'expiredSessionId' IS NULL OR p_payload->>'expiredSessionId' !~ '^cs_test_[A-Za-z0-9_]+$' OR p_payload->>'attemptId' IS NULL THEN RETURN NULL; END IF;
  UPDATE public.bonus_campaign_sandbox_memberships SET attempt_id=(p_payload->>'attemptId')::uuid,checkout_session_id=NULL,updated_at=now()
   WHERE member_id=mid AND state='pending' AND NOT risk_hold AND customer_id IS NULL AND subscription_id IS NULL AND paid_until IS NULL AND checkout_session_id=p_payload->>'expiredSessionId';
  IF NOT FOUND THEN RETURN NULL; END IF;
 ELSIF p_action='attach' THEN
  UPDATE public.bonus_campaign_sandbox_memberships SET checkout_session_id=p_payload->>'sessionId',updated_at=now() WHERE member_id=mid AND attempt_id=(p_payload->>'attemptId')::uuid AND (checkout_session_id IS NULL OR checkout_session_id=p_payload->>'sessionId') AND state='pending';
  IF NOT FOUND THEN RETURN NULL; END IF;
 END IF;
 SELECT * INTO row FROM public.bonus_campaign_sandbox_memberships WHERE member_id=mid;
 IF row.member_id IS NULL THEN RETURN jsonb_build_object('state','none','sandboxPremier',false); END IF;
 RETURN jsonb_build_object('state',row.state,'attemptId',row.attempt_id,'sessionId',row.checkout_session_id,'customerId',row.customer_id,'subscriptionId',row.subscription_id,'sandboxPremier',row.state='active' AND NOT row.risk_hold AND row.paid_until>now(),'paidUntil',row.paid_until);
END $function$;
COMMIT;
