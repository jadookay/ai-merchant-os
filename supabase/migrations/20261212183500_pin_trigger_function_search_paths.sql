-- Pin trigger functions to an empty search_path. All relation references are schema-qualified;
-- pg_catalog built-ins remain implicitly available.
ALTER FUNCTION public.prevent_locked_journal_entry() SET search_path = '';
ALTER FUNCTION public.prevent_locked_journal_line() SET search_path = '';
ALTER FUNCTION public.set_accounting_settings_updated_at() SET search_path = '';
ALTER FUNCTION public.set_merchants_updated_at() SET search_path = '';
