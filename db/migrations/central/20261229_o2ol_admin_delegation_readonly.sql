-- EVG central PRELAUNCH ONLY. No owner/account grants, no proof issuance from browsers.
-- Trusted device verifier must independently establish request-bound evidence before it can be consumed.
-- Mutating scopes remain denied until operation-bound fresh password/MFA proof is implemented.
BEGIN;
INSERT INTO evg_identity.platform_roles(platform_key,role_key,description,privileged) VALUES ('one2onelove','owner','Owner-only One2OneLove campaign administrative access through EPSCIE verified security gateway',true),('one2onelove','administrator','Scoped One2OneLove campaign administrative reporting through EPSCIE verified security gateway',true) ON CONFLICT(platform_key,role_key) DO NOTHING;

CREATE TABLE evg_admin_security.o2ol_campaign_admin_proofs(
 proof_id uuid PRIMARY KEY, request_id uuid UNIQUE NOT NULL, user_id uuid NOT NULL REFERENCES evg_identity.profiles(user_id), device_id uuid NOT NULL,
 session_sha256 bytea NOT NULL REFERENCES evg_admin_security.admin_sessions(session_sha256), assertion_sha256 bytea NOT NULL CHECK(octet_length(assertion_sha256)=32),
 scope text NOT NULL CHECK(scope IN ('campaign:read','campaign:billing:read')),
 proof_sha256 bytea NOT NULL UNIQUE CHECK(octet_length(proof_sha256)=32),
 verifier_ref text NOT NULL CHECK(length(btrim(verifier_ref)) BETWEEN 1 AND 120),
 verified_at timestamptz NOT NULL, expires_at timestamptz NOT NULL, consumed_at timestamptz,
 FOREIGN KEY(user_id,device_id) REFERENCES evg_admin_security.devices(user_id,device_id),
 CHECK(expires_at>verified_at AND expires_at<=verified_at+interval '60 seconds'),
 CHECK(consumed_at IS NULL OR consumed_at BETWEEN verified_at AND expires_at));

CREATE TABLE evg_admin_security.o2ol_campaign_admin_delegations(
 request_id uuid PRIMARY KEY, proof_id uuid NOT NULL UNIQUE REFERENCES evg_admin_security.o2ol_campaign_admin_proofs(proof_id),
 user_id uuid NOT NULL REFERENCES evg_identity.profiles(user_id), device_id uuid NOT NULL, audit_session_id uuid NOT NULL,
 role_key text NOT NULL CHECK(role_key IN ('owner','administrator')), scope text NOT NULL CHECK(scope IN ('campaign:read','campaign:billing:read')),
 authorized_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 FOREIGN KEY(user_id,device_id) REFERENCES evg_admin_security.devices(user_id,device_id));

REVOKE ALL ON evg_admin_security.o2ol_campaign_admin_proofs,evg_admin_security.o2ol_campaign_admin_delegations FROM PUBLIC;

CREATE OR REPLACE FUNCTION evg_admin_security.consume_o2ol_campaign_admin_proof(p_proof uuid,p_request uuid,p_assertion_sha256 bytea,p_scope text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE proof evg_admin_security.o2ol_campaign_admin_proofs%ROWTYPE; session_row evg_admin_security.admin_sessions%ROWTYPE; role_name text; now_at timestamptz:=statement_timestamp(); exp timestamptz;
BEGIN
 IF p_proof IS NULL OR p_request IS NULL OR p_scope IS NULL OR p_scope NOT IN ('campaign:read','campaign:billing:read') OR p_assertion_sha256 IS NULL OR octet_length(p_assertion_sha256)<>32 THEN RETURN NULL; END IF;
 SELECT * INTO proof FROM evg_admin_security.o2ol_campaign_admin_proofs p WHERE p.proof_id=p_proof AND p.request_id=p_request AND p.assertion_sha256=p_assertion_sha256 AND p.scope=p_scope AND p.consumed_at IS NULL AND p.verified_at<=now_at AND p.expires_at>now_at FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO session_row FROM evg_admin_security.admin_sessions s WHERE s.session_sha256=proof.session_sha256 AND s.user_id=proof.user_id AND s.device_id=proof.device_id AND s.verifier_ref=proof.verifier_ref AND s.revoked_at IS NULL AND s.issued_at<=proof.verified_at FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF NOT EXISTS(SELECT 1 FROM neon_auth."user" u WHERE u.id=proof.user_id AND u."emailVerified" IS TRUE AND COALESCE(u.banned,false)=false) THEN RETURN NULL; END IF;
 IF evg_admin_security.admin_session_allowed(proof.session_sha256,proof.user_id,'one2onelove','owner') THEN role_name:='owner';
 ELSIF evg_admin_security.admin_session_allowed(proof.session_sha256,proof.user_id,'one2onelove','administrator') THEN role_name:='administrator'; ELSE RETURN NULL; END IF;
 exp:=least(proof.expires_at,session_row.expires_at,session_row.last_activity_at+interval '15 minutes');
 IF exp<=now_at THEN RETURN NULL; END IF;
 INSERT INTO evg_admin_security.o2ol_campaign_admin_delegations(request_id,proof_id,user_id,device_id,audit_session_id,role_key,scope) VALUES(p_request,p_proof,proof.user_id,proof.device_id,session_row.audit_session_id,role_name,p_scope);
 UPDATE evg_admin_security.o2ol_campaign_admin_proofs SET consumed_at=now_at WHERE proof_id=p_proof AND consumed_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Proof already consumed'; END IF;
 RETURN jsonb_build_object('active',true,'audience','one2onelove-campaign-prelaunch','subject',proof.user_id::text,'deviceRef',proof.device_id::text,'sessionRef',session_row.audit_session_id::text,'role',CASE WHEN role_name='owner' THEN 'owner' ELSE 'admin' END,'deviceApproved',true,'mfaVerified',true,'expiresAt',floor(extract(epoch FROM exp))::bigint,'scopes',jsonb_build_array(p_scope));
END $fn$;

REVOKE ALL ON FUNCTION evg_admin_security.consume_o2ol_campaign_admin_proof(uuid,uuid,bytea,text) FROM PUBLIC;
COMMIT;
