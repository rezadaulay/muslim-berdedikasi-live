-- Only the server role can execute these functions. The functions own the
-- write path while table access remains restricted by RLS and grants.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
ALTER FUNCTION public.submit_feedback(uuid,text,text) SECURITY DEFINER;
ALTER FUNCTION public.submit_feedback(uuid,text,text) SET search_path = pg_catalog, public;
ALTER FUNCTION public.approve_feedback(uuid,text) SECURITY DEFINER;
ALTER FUNCTION public.approve_feedback(uuid,text) SET search_path = pg_catalog, public;
ALTER FUNCTION public.set_event_control(boolean,boolean) SECURITY DEFINER;
ALTER FUNCTION public.set_event_control(boolean,boolean) SET search_path = pg_catalog, public;
REVOKE ALL ON FUNCTION public.submit_feedback(uuid,text,text),
  public.approve_feedback(uuid,text), public.set_event_control(boolean,boolean) FROM PUBLIC;
