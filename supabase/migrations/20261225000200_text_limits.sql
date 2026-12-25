-- Allow up to 300 visible graphemes in the API, including multi-codepoint emoji.
-- The byte limit keeps a full 1,000-item stage response within the function payload limit.
ALTER TABLE submissions DROP CONSTRAINT submissions_original_text_check;
ALTER TABLE submissions ADD CONSTRAINT submissions_original_text_check
  CHECK (char_length(original_text) >= 1 AND octet_length(original_text) <= 4096);
ALTER TABLE submissions DROP CONSTRAINT submissions_stage_text_check;
ALTER TABLE submissions ADD CONSTRAINT submissions_stage_text_check
  CHECK (stage_text IS NULL OR (char_length(stage_text) >= 1 AND octet_length(stage_text) <= 4096));
