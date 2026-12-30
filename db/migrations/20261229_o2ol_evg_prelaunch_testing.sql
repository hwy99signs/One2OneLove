-- Apply ONLY to EVG User Central prelaunch (br-patient-lab-bdgrormg).
-- Recorded after guarded prelaunch application. No production connection changed.
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM evg_identity.platform_connections c JOIN neon_auth."oauthClient" o ON o."clientId"=c.oauth_client_id JOIN neon_auth."oauthResource" r ON r.identifier=c.resource_uri WHERE c.platform_key='one2onelove' AND c.environment='prelaunch' AND c.connection_state IN ('staged','testing') AND c.oauth_client_id='oaCeTHJeOIuDHESnCDblfLrccsiDOXPL' AND c.resource_uri='https://one2onelove-campaign-auth-prelaunch.hwy99signs.workers.dev' AND o.disabled IS FALSE AND o."requirePKCE" IS TRUE AND o."redirectUris" ? 'https://prelaunch-o2ol-unified-20261030-one2onelove-launch.hwy99signs.workers.dev/api/bonus-campaign/auth/callback' AND o."tokenEndpointAuthMethod"='none' AND r.disabled IS FALSE) THEN RAISE EXCEPTION 'Exact isolated OAuth test connection not ready'; END IF;
END $$;
UPDATE evg_identity.platform_connections SET connection_state='testing',updated_at=now() WHERE platform_key='one2onelove' AND environment='prelaunch' AND connection_state='staged' AND oauth_client_id='oaCeTHJeOIuDHESnCDblfLrccsiDOXPL' AND resource_uri='https://one2onelove-campaign-auth-prelaunch.hwy99signs.workers.dev';
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM evg_identity.platform_connections WHERE platform_key='one2onelove' AND environment='prelaunch' AND connection_state='testing') THEN RAISE EXCEPTION 'Prelaunch connection test activation failed'; END IF; END $$;
COMMIT;
