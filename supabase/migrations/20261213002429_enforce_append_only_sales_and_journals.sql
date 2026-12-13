-- Keep posted sales and accounting journals append-only from authenticated clients.
-- Corrections must use the audited void/reversal and journal RPC workflows.
-- SECURITY DEFINER transaction functions perform the authorized writes after checking
-- merchant membership and permissions; clients need read access, not direct DML.

DROP POLICY IF EXISTS "own sales" ON public.sales;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.journal_entries;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.journal_entries;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.journal_entries;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.journal_lines;

-- Retain team/owner SELECT policies so authorized users can read reports.
