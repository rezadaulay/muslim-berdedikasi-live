ALTER TABLE submissions DROP CONSTRAINT submissions_original_text_check;
ALTER TABLE submissions ADD CONSTRAINT submissions_original_text_check
  CHECK (char_length(original_text) >= 1 AND octet_length(original_text) <= 8192);
ALTER TABLE submissions DROP CONSTRAINT submissions_stage_text_check;
ALTER TABLE submissions ADD CONSTRAINT submissions_stage_text_check
  CHECK (stage_text IS NULL OR (char_length(stage_text) >= 1 AND octet_length(stage_text) <= 8192));

CREATE OR REPLACE FUNCTION approve_feedback(p_id uuid, p_text text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE old_approval timestamptz; total bigint; used_bytes bigint; person_name text;
BEGIN
  PERFORM 1 FROM event_settings WHERE singleton FOR UPDATE;
  SELECT approved_at, nickname INTO old_approval, person_name FROM submissions WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF old_approval IS NULL THEN
    SELECT count(*) INTO total FROM submissions WHERE approved_at IS NOT NULL;
    IF total >= 1000 THEN RETURN 'full'; END IF;
  END IF;
  SELECT coalesce(sum(octet_length(stage_text) + coalesce(octet_length(nickname), 0)), 0)
    INTO used_bytes FROM submissions WHERE approved_at IS NOT NULL AND id <> p_id;
  IF used_bytes + octet_length(p_text) + coalesce(octet_length(person_name), 0) > 4000000 THEN RETURN 'full_bytes'; END IF;
  UPDATE submissions SET stage_text = p_text, approved_at = coalesce(approved_at, clock_timestamp()) WHERE id = p_id;
  UPDATE event_settings SET stage_version = stage_version + 1 WHERE singleton;
  RETURN 'approved';
END $$;
REVOKE ALL ON FUNCTION approve_feedback(uuid,text) FROM PUBLIC;
