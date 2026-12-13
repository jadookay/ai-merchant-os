-- Remove legacy owner-wide DML policies that still permitted hard deletion.
-- Owner access is already granted by private.user_can_access_merchant in the
-- dedicated SELECT/INSERT/UPDATE policies; those narrower policies remain.

DROP POLICY IF EXISTS "own expenses" ON public.expenses;
DROP POLICY IF EXISTS "own products" ON public.products;
DROP POLICY IF EXISTS "purchases_owner_delete" ON public.purchases;
DROP POLICY IF EXISTS "suppliers_owner_delete" ON public.suppliers;
