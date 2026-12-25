-- Run after creating the mb9_runtime LOGIN role with a private password.
GRANT USAGE ON SCHEMA public TO mb9_runtime;
GRANT SELECT (singleton, form_open, stage_on, stage_version) ON public.event_settings TO mb9_runtime;
GRANT SELECT (id, submitted_at, consent_at, original_text, nickname, stage_text, approved_at)
  ON public.submissions TO mb9_runtime;
CREATE POLICY mb9_runtime_settings_read ON public.event_settings FOR SELECT TO mb9_runtime USING (true);
CREATE POLICY mb9_runtime_submissions_read ON public.submissions FOR SELECT TO mb9_runtime USING (true);
GRANT EXECUTE ON FUNCTION public.submit_feedback(uuid,text,text),
  public.approve_feedback(uuid,text), public.set_event_control(boolean,boolean),
  public.delete_feedback(uuid) TO mb9_runtime;
