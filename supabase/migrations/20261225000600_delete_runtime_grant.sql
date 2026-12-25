DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mb9_runtime') THEN
    GRANT EXECUTE ON FUNCTION public.delete_feedback(uuid) TO mb9_runtime;
  END IF;
END $$;
