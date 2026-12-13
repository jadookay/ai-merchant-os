-- The dedicated team policies call private.user_can_access_merchant, which
-- explicitly grants the merchant owner access and applies role/permission checks
-- to staff. Remove the redundant owner-only policies to avoid permissive OR
-- evaluation and keep one consistent authorization path per table/action.

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.accounting_settings;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.accounting_settings;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.accounting_settings;

DROP POLICY IF EXISTS "shericeri own rows select" ON public.audit_log;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.bank_accounts;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.bank_accounts;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.bank_accounts;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.bills;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.bills;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.bills;

DROP POLICY IF EXISTS "budgets_owner_delete" ON public.budgets;
DROP POLICY IF EXISTS "budgets_owner_insert" ON public.budgets;
DROP POLICY IF EXISTS "budgets_owner_select" ON public.budgets;
DROP POLICY IF EXISTS "budgets_owner_update" ON public.budgets;

DROP POLICY IF EXISTS "cash_entries_owner_insert" ON public.cash_entries;
DROP POLICY IF EXISTS "cash_entries_owner_select" ON public.cash_entries;
DROP POLICY IF EXISTS "cash_entries_owner_update" ON public.cash_entries;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.chart_of_accounts;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.chart_of_accounts;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.chart_of_accounts;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.customers;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.customers;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.customers;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.invoices;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.invoices;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.invoices;

DROP POLICY IF EXISTS "shericeri own rows select" ON public.journal_entries;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.journal_lines;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.payments;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.payments;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.payments;

DROP POLICY IF EXISTS "purchases_owner_select" ON public.purchases;
DROP POLICY IF EXISTS "purchases_owner_update" ON public.purchases;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.recurring_transactions;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.recurring_transactions;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.recurring_transactions;

DROP POLICY IF EXISTS "suppliers_owner_insert" ON public.suppliers;
DROP POLICY IF EXISTS "suppliers_owner_select" ON public.suppliers;
DROP POLICY IF EXISTS "suppliers_owner_update" ON public.suppliers;

DROP POLICY IF EXISTS "shericeri own rows insert" ON public.tax_rates;
DROP POLICY IF EXISTS "shericeri own rows select" ON public.tax_rates;
DROP POLICY IF EXISTS "shericeri own rows update" ON public.tax_rates;
