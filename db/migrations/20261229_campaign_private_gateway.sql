-- Isolated prelaunch only. Existing activation locks and consent rules remain intact.
BEGIN;
CREATE OR REPLACE FUNCTION public.bonus_campaign_private_operation(p_subject text,p_track text,p_action text,p_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE sid uuid; pid uuid; eid uuid; photo_id uuid; media public.bonus_campaign_private_photos%ROWTYPE; entry_id uuid; can_read boolean; can_upload boolean; obj text; w integer; d date; result jsonb;
BEGIN
 IF p_subject IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 255 OR p_track NOT IN ('couples','solo') OR p_action NOT IN ('journal_list','journal_create','photo_list','photo_read','photo_reserve','photo_finish') OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN NULL; END IF;
 SELECT s.id INTO sid FROM public.bonus_campaign_member_entitlements m JOIN public.bonus_campaign_member_subscribers l ON l.member_id=m.id AND l.revoked_at IS NULL AND l.verified_at<=now() JOIN public.bonus_campaign_subscribers s ON s.id=l.subscriber_id AND s.status='confirmed' JOIN public.bonus_campaign_controls c ON c.singleton AND c.subscriber_access_enabled WHERE m.central_subject=p_subject AND m.status='active' AND EXISTS(SELECT 1 FROM public.bonus_campaign_active_entitlements e WHERE e.central_subject=m.central_subject AND e.feature_code='basic_passport');
 IF sid IS NULL THEN RETURN NULL; END IF;
 SELECT private_reads_enabled,uploads_enabled INTO can_read,can_upload FROM public.bonus_campaign_media_controls WHERE singleton;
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
END $$;
REVOKE ALL ON FUNCTION public.bonus_campaign_private_operation(text,text,text,jsonb) FROM PUBLIC;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='bonus_campaign_private_gateway') THEN CREATE ROLE bonus_campaign_private_gateway NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS; END IF; END $$;
GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_private_gateway;
GRANT USAGE ON SCHEMA public TO bonus_campaign_private_gateway;
GRANT EXECUTE ON FUNCTION public.bonus_campaign_private_operation(text,text,text,jsonb) TO bonus_campaign_private_gateway;
COMMIT;
