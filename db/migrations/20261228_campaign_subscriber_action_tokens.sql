-- Private hashed action tokens. Issuance and consumption roles remain NOLOGIN. No email dispatch or payment access.
BEGIN;
CREATE TABLE public.bonus_campaign_subscriber_action_tokens (
 token_hash text PRIMARY KEY CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 subscriber_id uuid NOT NULL REFERENCES public.bonus_campaign_subscribers(id),
 purpose text NOT NULL CHECK(purpose IN ('confirm','unsubscribe')),
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz,
 consumed_at timestamptz, revoked_at timestamptz,
 CHECK((purpose='confirm' AND expires_at IS NOT NULL AND expires_at>created_at AND expires_at<=created_at+interval '24 hours') OR (purpose='unsubscribe' AND expires_at IS NULL)),
 CHECK(consumed_at IS NULL OR consumed_at>=created_at),
 CHECK(revoked_at IS NULL OR revoked_at>=created_at),
 CHECK(consumed_at IS NULL OR revoked_at IS NULL)
);

CREATE INDEX bonus_campaign_subscriber_tokens_sub_idx ON public.bonus_campaign_subscriber_action_tokens(subscriber_id,purpose);

CREATE FUNCTION public.bonus_campaign_issue_action_token(p_subscriber uuid,p_purpose text,p_hash text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE current_status text;
BEGIN
 IF p_purpose IS NULL OR p_purpose NOT IN ('confirm','unsubscribe') OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
 SELECT status INTO current_status FROM public.bonus_campaign_subscribers WHERE id=p_subscriber FOR UPDATE;
 IF NOT FOUND OR current_status='unsubscribed' OR (p_purpose='confirm' AND current_status<>'pending') THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM public.bonus_campaign_subscriber_action_tokens WHERE token_hash=p_hash) THEN RETURN false; END IF;
 IF p_purpose='confirm' THEN
  UPDATE public.bonus_campaign_subscriber_action_tokens SET revoked_at=now() WHERE subscriber_id=p_subscriber AND purpose='confirm' AND consumed_at IS NULL AND revoked_at IS NULL;
 END IF;
 INSERT INTO public.bonus_campaign_subscriber_action_tokens(token_hash,subscriber_id,purpose,expires_at)
 VALUES(p_hash,p_subscriber,p_purpose,CASE WHEN p_purpose='confirm' THEN now()+interval '24 hours' ELSE NULL END);
 RETURN true;
END $$;

CREATE FUNCTION public.bonus_campaign_consume_action_token(p_purpose text,p_hash text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE sub_id uuid; current_status text;
BEGIN
 IF p_purpose IS NULL OR p_purpose NOT IN ('confirm','unsubscribe') OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
 SELECT subscriber_id INTO sub_id FROM public.bonus_campaign_subscriber_action_tokens WHERE token_hash=p_hash AND purpose=p_purpose;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT status INTO current_status FROM public.bonus_campaign_subscribers WHERE id=sub_id FOR UPDATE;
 IF NOT FOUND OR current_status='unsubscribed' OR (p_purpose='confirm' AND current_status<>'pending') THEN RETURN false; END IF;
 UPDATE public.bonus_campaign_subscriber_action_tokens SET consumed_at=now() WHERE token_hash=p_hash AND purpose=p_purpose AND subscriber_id=sub_id AND consumed_at IS NULL AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>now());
 IF NOT FOUND THEN RETURN false; END IF;
 IF p_purpose='confirm' THEN
  UPDATE public.bonus_campaign_subscribers SET status='confirmed',confirmed_at=now(),confirmation_token_hash=NULL,confirmation_expires_at=NULL WHERE id=sub_id;
 ELSE
  UPDATE public.bonus_campaign_subscribers SET status='unsubscribed',unsubscribed_at=now(),confirmation_token_hash=NULL,confirmation_expires_at=NULL WHERE id=sub_id;
  UPDATE public.bonus_campaign_subscriber_action_tokens SET revoked_at=now() WHERE subscriber_id=sub_id AND consumed_at IS NULL AND revoked_at IS NULL;
  UPDATE public.bonus_campaign_delivery_ledger SET state='suppressed',updated_at=now() WHERE subscriber_id=sub_id AND state IN ('blocked','queued');
 END IF;
 RETURN true;
END $$;

REVOKE ALL ON public.bonus_campaign_subscriber_action_tokens FROM PUBLIC;

REVOKE ALL ON FUNCTION public.bonus_campaign_issue_action_token(uuid,text,text),public.bonus_campaign_consume_action_token(text,text) FROM PUBLIC;

CREATE ROLE bonus_campaign_token_issuer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

CREATE ROLE bonus_campaign_token_consumer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

GRANT CONNECT ON DATABASE one2onelove TO bonus_campaign_token_issuer,bonus_campaign_token_consumer;

GRANT USAGE ON SCHEMA public TO bonus_campaign_token_issuer,bonus_campaign_token_consumer;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_issue_action_token(uuid,text,text) TO bonus_campaign_token_issuer;

GRANT EXECUTE ON FUNCTION public.bonus_campaign_consume_action_token(text,text) TO bonus_campaign_token_consumer;
COMMIT;
