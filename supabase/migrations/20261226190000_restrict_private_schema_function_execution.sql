-- Least-privilege boundary for internal helpers in the private schema.
-- RLS policies call user_can_access_merchant directly, so that one helper
-- remains executable by authenticated users. All other private routines are
-- internal implementation details invoked by owner-controlled RPCs/triggers.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.team_login_attempts FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION private.user_can_access_merchant(uuid, text)
  TO authenticated;

-- Functions created by the postgres migration owner in this schema must not
-- inherit PostgreSQL's default PUBLIC EXECUTE grant.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA private
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

DO $$
DECLARE
  v_helper regprocedure := 'private.user_can_access_merchant(uuid,text)'::regprocedure;
  v_overbroad integer;
BEGIN
  IF NOT has_function_privilege('authenticated',v_helper,'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated users must retain the RLS merchant-permission helper.';
  END IF;
  IF has_function_privilege('anon',v_helper,'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute the private merchant-permission helper.';
  END IF;

  IF has_table_privilege('anon','public.team_login_attempts','SELECT')
     OR has_table_privilege('anon','public.team_login_attempts','INSERT')
     OR has_table_privilege('anon','public.team_login_attempts','UPDATE')
     OR has_table_privilege('anon','public.team_login_attempts','DELETE')
     OR has_table_privilege('authenticated','public.team_login_attempts','SELECT')
     OR has_table_privilege('authenticated','public.team_login_attempts','INSERT')
     OR has_table_privilege('authenticated','public.team_login_attempts','UPDATE')
     OR has_table_privilege('authenticated','public.team_login_attempts','DELETE') THEN
    RAISE EXCEPTION 'team_login_attempts must remain RPC-only and inaccessible to client roles.';
  END IF;
  SELECT count(*)::integer INTO v_overbroad
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='private'
    AND p.prokind='f'
    AND p.oid<>v_helper
    AND (
      has_function_privilege('anon',p.oid,'EXECUTE')
      OR has_function_privilege('authenticated',p.oid,'EXECUTE')
    );

  IF v_overbroad<>0 THEN
    RAISE EXCEPTION 'Private schema still exposes % internal functions to anon/authenticated.',v_overbroad;
  END IF;
END $$;
