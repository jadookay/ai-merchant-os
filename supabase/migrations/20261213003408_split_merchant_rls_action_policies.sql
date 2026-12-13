-- Split broad ALL policies so each table/action has one purpose.
-- SELECT access is already covered by the dedicated read policies.

DROP POLICY IF EXISTS "own merchant row" ON public.merchants;
CREATE POLICY merchants_owner_insert
  ON public.merchants FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "merchant_members_manage" ON public.merchant_members;
CREATE POLICY merchant_members_manage_insert
  ON public.merchant_members FOR INSERT TO authenticated
  WITH CHECK (private.user_can_access_merchant(merchant_id,'manage_team'));
CREATE POLICY merchant_members_manage_update
  ON public.merchant_members FOR UPDATE TO authenticated
  USING (private.user_can_access_merchant(merchant_id,'manage_team'))
  WITH CHECK (private.user_can_access_merchant(merchant_id,'manage_team'));
CREATE POLICY merchant_members_manage_delete
  ON public.merchant_members FOR DELETE TO authenticated
  USING (private.user_can_access_merchant(merchant_id,'manage_team'));
