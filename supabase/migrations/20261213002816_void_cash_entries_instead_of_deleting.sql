ALTER TABLE public.cash_entries
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS voided_by uuid,
  ADD COLUMN IF NOT EXISTS voided_by_name text,
  ADD COLUMN IF NOT EXISTS void_reason text;

ALTER TABLE public.cash_entries
  DROP CONSTRAINT IF EXISTS cash_entries_void_metadata_check;

ALTER TABLE public.cash_entries
  ADD CONSTRAINT cash_entries_void_metadata_check CHECK (
    (voided_at IS NULL AND voided_by IS NULL AND voided_by_name IS NULL AND void_reason IS NULL)
    OR
    (voided_at IS NOT NULL AND voided_by IS NOT NULL AND length(trim(coalesce(void_reason,''))) >= 3)
  );

-- A cash movement remains an immutable source document after its reversal.
-- Keep authenticated users on the update path for audited void metadata; remove
-- hard-delete permission from both owner and team policies.
DROP POLICY IF EXISTS "cash_entries_owner_delete" ON public.cash_entries;
DROP POLICY IF EXISTS "cash_entries_team_delete" ON public.cash_entries;
