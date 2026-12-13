-- Keep posted sales and accounting journals append-only from authenticated clients.
-- Corrections must use the audited void/reversal and journal RPC workflows.
-- SECURITY DEFINER transaction functions perform the authorized writes after checking
-- merchant membership and permissions; clients need read access, not direct DML.

-- Sales are immutable source documents after posting. The app uses
-- shericeri_sync_sale_stock for creation and shericeri_void_sale for cancellation.
DROP POLICY IF EXISTS "own sales" ON public.sales;

-- Journal entries are immutable after posting. The journal sync RPC performs
-- idempotent, permission-checked posting and correction workflows.
DROP POLICY IF EXISTS "shericeri own rows insert" ON public.journal_entries;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.journal_entries;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.journal_entries;

-- Journal lines must only be written atomically with their parent entry by
-- shericeri_sync_journal_batch (or trusted database-side posting functions).
DROP POLICY IF EXISTS "shericeri own rows insert" ON public.journal_lines;

-- Retain team/owner SELECT policies so authorized users can read reports.
