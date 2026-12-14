-- Keep journal posting RPCs unavailable to anonymous clients.
-- Both routines enforce merchant ownership with auth.uid() in their bodies.
-- Authenticated clients retain the existing RPC capability; ledger behavior is unchanged.
REVOKE ALL ON FUNCTION public.shericeri_post_journal_entry(uuid,date,text,text,uuid,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shericeri_post_journal_entry_v2(uuid,uuid,date,text,text,uuid,jsonb) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.shericeri_post_journal_entry(uuid,date,text,text,uuid,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.shericeri_post_journal_entry_v2(uuid,uuid,date,text,text,uuid,jsonb) TO authenticated;

DO $$
BEGIN
  IF has_function_privilege('anon', 'public.shericeri_post_journal_entry(uuid,date,text,text,uuid,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.shericeri_post_journal_entry_v2(uuid,uuid,date,text,text,uuid,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous journal posting RPC execution remains enabled';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.shericeri_post_journal_entry(uuid,date,text,text,uuid,jsonb)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.shericeri_post_journal_entry_v2(uuid,uuid,date,text,text,uuid,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated journal posting RPC execution was not preserved';
  END IF;
END;
$$;
