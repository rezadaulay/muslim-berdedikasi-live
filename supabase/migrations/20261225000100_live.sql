CREATE TABLE event_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  form_open boolean NOT NULL DEFAULT true,
  stage_on boolean NOT NULL DEFAULT false,
  stage_version bigint NOT NULL DEFAULT 1 CHECK (stage_version > 0)
);
INSERT INTO event_settings(singleton) VALUES (true);
CREATE TABLE submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_token uuid NOT NULL UNIQUE,
  submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  consent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  original_text text NOT NULL CHECK (char_length(original_text) BETWEEN 1 AND 1200),
  nickname text CHECK (char_length(nickname) <= 80),
  stage_text text CHECK (char_length(stage_text) BETWEEN 1 AND 1200),
  approved_at timestamptz,
  CHECK ((stage_text IS NULL) = (approved_at IS NULL))
);
CREATE INDEX submissions_panel_order ON submissions (submitted_at DESC, id DESC);
CREATE INDEX submissions_stage_order ON submissions (submitted_at DESC, id DESC) WHERE approved_at IS NOT NULL;

-- Serialize intake against form closure and make retries idempotent.
CREATE FUNCTION submit_feedback(p_token uuid, p_text text, p_name text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE is_open boolean; existing record;
BEGIN
  SELECT form_open INTO is_open FROM event_settings WHERE singleton FOR SHARE;
  SELECT original_text, nickname INTO existing FROM submissions WHERE request_token = p_token;
  IF FOUND THEN
    IF existing.original_text <> p_text OR existing.nickname IS DISTINCT FROM p_name THEN RETURN 'conflict'; END IF;
    RETURN 'saved';
  END IF;
  IF NOT is_open THEN RETURN 'closed'; END IF;
  INSERT INTO submissions(request_token, original_text, nickname) VALUES (p_token, p_text, p_name)
  ON CONFLICT (request_token) DO NOTHING;
  SELECT original_text, nickname INTO existing FROM submissions WHERE request_token = p_token;
  IF existing.original_text <> p_text OR existing.nickname IS DISTINCT FROM p_name THEN RETURN 'conflict'; END IF;
  RETURN 'saved';
END $$;
-- All changes to the displayed queue and its version share one transaction.
CREATE FUNCTION approve_feedback(p_id uuid, p_text text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE old_approval timestamptz; total bigint;
BEGIN
  PERFORM 1 FROM event_settings WHERE singleton FOR UPDATE;
  SELECT approved_at INTO old_approval FROM submissions WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF old_approval IS NULL THEN
    SELECT count(*) INTO total FROM submissions WHERE approved_at IS NOT NULL;
    IF total >= 1000 THEN RETURN 'full'; END IF;
  END IF;
  UPDATE submissions SET stage_text = p_text, approved_at = coalesce(approved_at, clock_timestamp()) WHERE id = p_id;
  UPDATE event_settings SET stage_version = stage_version + 1 WHERE singleton;
  RETURN 'approved';
END $$;
CREATE FUNCTION set_event_control(p_form boolean, p_stage boolean)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE event_settings SET
    form_open = coalesce(p_form, form_open),
    stage_version = stage_version + CASE WHEN p_stage IS NOT NULL AND p_stage <> stage_on THEN 1 ELSE 0 END,
    stage_on = coalesce(p_stage, stage_on)
  WHERE singleton;
END $$;
ALTER TABLE event_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON event_settings, submissions FROM PUBLIC;
REVOKE ALL ON FUNCTION submit_feedback(uuid,text,text), approve_feedback(uuid,text), set_event_control(boolean,boolean) FROM PUBLIC;
-- Only the server's PostgreSQL connection owns these objects. Supabase API roles have no grants.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON event_settings, submissions FROM anon;
    REVOKE ALL ON FUNCTION submit_feedback(uuid,text,text), approve_feedback(uuid,text), set_event_control(boolean,boolean) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON event_settings, submissions FROM authenticated;
    REVOKE ALL ON FUNCTION submit_feedback(uuid,text,text), approve_feedback(uuid,text), set_event_control(boolean,boolean) FROM authenticated;
  END IF;
END $$;
