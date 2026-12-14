-- Restore owner visibility of the merchant profile in the isolated preview.
-- Keep team access governed by the existing merchants_team_select policy.
create policy "merchants_owner_select"
on public.merchants
for select
to authenticated
using ((select auth.uid()) = user_id);
