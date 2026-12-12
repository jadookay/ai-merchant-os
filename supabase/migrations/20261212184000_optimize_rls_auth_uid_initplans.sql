-- Evaluate auth.uid() once per statement in RLS policy expressions instead of per row.
-- This preserves the exact authorization predicate; it only makes the call init-plan eligible.
DO $$
DECLARE
  p record;
  v_qual text;
  v_check text;
  v_stmt text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname='public'
      AND (coalesce(qual,'') LIKE '%auth.uid()%'
        OR coalesce(with_check,'') LIKE '%auth.uid()%')
      AND coalesce(qual,'') NOT LIKE '%select auth.uid()%'
      AND coalesce(with_check,'') NOT LIKE '%select auth.uid()%'
  LOOP
    v_qual := CASE WHEN p.qual IS NULL THEN NULL ELSE replace(p.qual,'auth.uid()','(select auth.uid())') END;
    v_check := CASE WHEN p.with_check IS NULL THEN NULL ELSE replace(p.with_check,'auth.uid()','(select auth.uid())') END;
    v_stmt := format('ALTER POLICY %I ON %I.%I',p.policyname,p.schemaname,p.tablename);
    IF v_qual IS NOT NULL THEN v_stmt := v_stmt || format(' USING (%s)',v_qual); END IF;
    IF v_check IS NOT NULL THEN v_stmt := v_stmt || format(' WITH CHECK (%s)',v_check); END IF;
    EXECUTE v_stmt;
  END LOOP;
END $$;
