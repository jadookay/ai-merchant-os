-- Purchase creation is an authenticated owner workflow.
-- The existing auth.uid() owner check remains unchanged; narrow the policy role
-- so anonymous requests are rejected at the policy boundary as well.
ALTER POLICY "purchases_owner_insert"
  ON public.purchases
  TO authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname='public'
      AND tablename='purchases'
      AND policyname='purchases_owner_insert'
      AND 'anon' = ANY(roles)
  ) THEN
    RAISE EXCEPTION 'purchases_owner_insert still applies to anon';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname='public'
      AND tablename='purchases'
      AND policyname='purchases_owner_insert'
      AND 'authenticated' = ANY(roles)
  ) THEN
    RAISE EXCEPTION 'purchases_owner_insert no longer applies to authenticated';
  END IF;
END;
$$;
