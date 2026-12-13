-- Transaction sources, financial setup records and operational master data are retained.
-- The app uses audited voids or soft-deactivation for these entities; direct
-- authenticated DELETE is not part of the supported workflow.

DROP POLICY IF EXISTS "accounting_settings_team_delete" ON public.accounting_settings;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.accounting_settings;

DROP POLICY IF EXISTS "bank_accounts_team_delete" ON public.bank_accounts;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.bank_accounts;

DROP POLICY IF EXISTS "bills_team_delete" ON public.bills;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.bills;

DROP POLICY IF EXISTS "chart_of_accounts_team_delete" ON public.chart_of_accounts;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.chart_of_accounts;

DROP POLICY IF EXISTS "customers_team_delete" ON public.customers;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.customers;

DROP POLICY IF EXISTS "expenses_team_delete" ON public.expenses;

DROP POLICY IF EXISTS "invoices_team_delete" ON public.invoices;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.invoices;

DROP POLICY IF EXISTS "payments_team_delete" ON public.payments;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.payments;

DROP POLICY IF EXISTS "products_team_delete" ON public.products;

DROP POLICY IF EXISTS "recurring_transactions_team_delete" ON public.recurring_transactions;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.recurring_transactions;

DROP POLICY IF EXISTS "suppliers_team_delete" ON public.suppliers;

DROP POLICY IF EXISTS "tax_rates_team_delete" ON public.tax_rates;
DROP POLICY IF EXISTS "shericeri own rows delete" ON public.tax_rates;
