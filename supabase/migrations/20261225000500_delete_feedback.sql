CREATE OR REPLACE FUNCTION public.delete_feedback(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE was_approved boolean;
BEGIN
  PERFORM 1 FROM public.event_settings WHERE singleton FOR UPDATE;
  DELETE FROM public.submissions WHERE id = p_id
    RETURNING approved_at IS NOT NULL INTO was_approved;
  IF NOT FOUND THEN RETURN false; END IF;
  IF was_approved THEN
    UPDATE public.event_settings SET stage_version = stage_version + 1 WHERE singleton;
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.delete_feedback(uuid) FROM PUBLIC;
