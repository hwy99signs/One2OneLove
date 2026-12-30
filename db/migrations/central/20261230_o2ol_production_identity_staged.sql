-- Additive production registry preparation. No login/client activation, role stays NOLOGIN.
BEGIN;
CREATE SCHEMA IF NOT EXISTS evg_o2ol_rpc;

REVOKE ALL ON SCHEMA evg_o2ol_rpc FROM PUBLIC;

DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='evg_o2ol_identity_rpc') THEN CREATE ROLE evg_o2ol_identity_rpc NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS; END IF; END $$;

INSERT INTO evg_identity.platform_connections(platform_key,environment,rollout_order,oauth_client_id,resource_uri,callback_uri,connection_state) VALUES('one2onelove','production',7,'fgPkWSadGyoJOzBDJFOrvBCHnkSFWTJL','https://one2onelove-campaign-auth-production.hwy99signs.workers.dev','https://one2onelove.com/api/bonus-campaign/auth/callback','staged') ON CONFLICT(platform_key,environment) DO NOTHING;

CREATE OR REPLACE FUNCTION evg_o2ol_rpc.sync_verified_identity(p_user_id uuid, p_email text)
 RETURNS TABLE(evg_user_id uuid, membership_status text, verified_email text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE canonical_email text; new_membership boolean;
BEGIN
 IF p_user_id IS NULL OR p_email IS NULL OR length(btrim(p_email)) NOT BETWEEN 3 AND 254 OR NOT EXISTS(SELECT 1 FROM evg_identity.platform_connections c WHERE c.platform_key='one2onelove' AND c.environment='production' AND c.connection_state='enabled' AND c.oauth_client_id='fgPkWSadGyoJOzBDJFOrvBCHnkSFWTJL' AND c.resource_uri='https://one2onelove-campaign-auth-production.hwy99signs.workers.dev') THEN RAISE EXCEPTION 'Campaign identity not enabled' USING ERRCODE='28000'; END IF;
 SELECT lower(btrim(u.email)) INTO canonical_email FROM neon_auth."user" u WHERE u.id=p_user_id AND u."emailVerified" IS TRUE AND COALESCE(u.banned,false)=false;
 IF canonical_email IS NULL OR canonical_email<>lower(btrim(p_email)) THEN RAISE EXCEPTION 'Verified identity required' USING ERRCODE='28000'; END IF;
 PERFORM evg_identity.ensure_verified_profile(p_user_id);
 PERFORM 1 FROM evg_identity.profiles p WHERE p.user_id=p_user_id AND p.account_state='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account inactive' USING ERRCODE='28000'; END IF;
 INSERT INTO evg_identity.memberships(user_id,platform_key,membership_state) VALUES(p_user_id,'one2onelove','pending') ON CONFLICT(user_id,platform_key) DO NOTHING;
 new_membership:=FOUND;
 SELECT m.membership_state INTO membership_status FROM evg_identity.memberships m WHERE m.user_id=p_user_id AND m.platform_key='one2onelove' FOR UPDATE;
 IF membership_status IS NULL OR membership_status NOT IN ('pending','active') THEN RAISE EXCEPTION 'Membership inactive' USING ERRCODE='28000'; END IF;
 IF new_membership THEN INSERT INTO evg_identity.audit_events(event_type,subject_user_id,platform_key,outcome,metadata) VALUES('identity.sync_verified',p_user_id,'one2onelove','success',jsonb_build_object('membership_state',membership_status,'privileges_granted',false)); END IF;
 evg_user_id:=p_user_id;verified_email:=canonical_email;RETURN NEXT;
END $function$
;

REVOKE ALL ON FUNCTION evg_o2ol_rpc.sync_verified_identity(uuid,text) FROM PUBLIC;

GRANT CONNECT ON DATABASE evg_user_central TO evg_o2ol_identity_rpc;

GRANT USAGE ON SCHEMA evg_o2ol_rpc TO evg_o2ol_identity_rpc;

GRANT EXECUTE ON FUNCTION evg_o2ol_rpc.sync_verified_identity(uuid,text) TO evg_o2ol_identity_rpc;
COMMIT;
