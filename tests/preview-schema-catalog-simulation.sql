\echo 'AIBOSX isolated preview schema simulation: catalog and access-control assertions'

DO $$
DECLARE
  v_public_tables integer;
  v_rls_tables integer;
  v_missing text[];
  v_has_rows boolean;
  r record;
BEGIN
  SELECT count(*) INTO v_public_tables
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r';

  SELECT count(*) INTO v_rls_tables
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity;

  IF v_public_tables < 35 THEN
    RAISE EXCEPTION 'Expected the current AIBOS public schema (at least 35 base tables); found %.', v_public_tables;
  END IF;
  IF v_public_tables <> v_rls_tables THEN
    RAISE EXCEPTION 'RLS coverage mismatch: % public base tables, % with RLS.', v_public_tables, v_rls_tables;
  END IF;

  SELECT array_agg(required_name) INTO v_missing
  FROM unnest(ARRAY[
    'merchants','merchant_members','merchant_device_sessions',
    'products','sales','payments','purchases','inventory_movements',
    'journal_entries','journal_lines','audit_log','product_batches','inventory_batch_movements',
    'payment_statement_imports','payment_statement_lines','payment_statement_matches'
  ]) AS required(required_name)
  WHERE to_regclass('public.'||required_name) IS NULL;

  IF coalesce(array_length(v_missing,1),0) > 0 THEN
    RAISE EXCEPTION 'Required financial/operations tables missing: %', array_to_string(v_missing, ', ');
  END IF;

  IF to_regprocedure('private.user_can_access_merchant(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'Owner/staff merchant authorization function is missing.';
  END IF;
  IF to_regprocedure('public.shericeri_sync_sale_cart(jsonb,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'Idempotent sale-cart sync RPC is missing.';
  END IF;
  IF to_regprocedure('public.shericeri_sync_sale_stock(jsonb,uuid,integer,integer)') IS NULL THEN
    RAISE EXCEPTION 'Sale-stock sync RPC is missing.';
  END IF;
  IF to_regprocedure('public.shericeri_void_sale(uuid,uuid,uuid,text,uuid)') IS NULL THEN
    RAISE EXCEPTION 'Audited sale-void RPC is missing.';
  END IF;
  IF to_regprocedure('public.shericeri_sync_purchase_stock(jsonb,uuid,integer,numeric,integer,numeric)') IS NULL THEN
    RAISE EXCEPTION 'Purchase stock sync RPC is missing.';
  END IF;
  IF to_regprocedure('private.consume_product_batches(uuid,uuid,uuid,integer,text,uuid,boolean,uuid)') IS NULL
     OR to_regprocedure('private.apply_inventory_batch_movement()') IS NULL THEN
    RAISE EXCEPTION 'FEFO batch movement enforcement functions are missing.';
  END IF;
  IF to_regprocedure('public.shericeri_list_product_batches(uuid,uuid)') IS NULL
     OR to_regprocedure('public.shericeri_list_merchant_product_batches(uuid)') IS NULL
     OR to_regprocedure('public.shericeri_update_product_batch(uuid,uuid,text,date,text)') IS NULL THEN
    RAISE EXCEPTION 'Batch list/update RPCs are missing.';
  END IF;
  IF to_regprocedure('public.shericeri_import_payment_statement(jsonb,jsonb)') IS NULL
     OR to_regprocedure('public.shericeri_list_payment_statement_imports(uuid)') IS NULL
     OR to_regprocedure('public.shericeri_list_payment_statement_lines(uuid,uuid)') IS NULL
     OR to_regprocedure('public.shericeri_get_payment_statement_match_candidates(uuid,uuid)') IS NULL
     OR to_regprocedure('public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text)') IS NULL
     OR to_regprocedure('public.shericeri_unmatch_payment_statement_line(uuid,uuid,text)') IS NULL
     OR to_regprocedure('public.shericeri_complete_payment_statement_import(uuid,uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'Mobile money statement import and reconciliation RPCs are missing.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sales' AND column_name='payment_provider')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sales' AND column_name='payment_reference') THEN
    RAISE EXCEPTION 'POS sales are missing mobile money provider/reference metadata columns.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='inventory_movements'
      AND t.tgname='aibos_apply_inventory_batch_movement' AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Inventory movements are not linked to batch-level stock movements.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='payment_statement_lines'
      AND t.tgname='payment_statement_lines_immutable' AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Imported provider statement lines are not protected as immutable records.';
  END IF;
  IF has_table_privilege('anon','public.product_batches','SELECT')
     OR has_table_privilege('authenticated','public.product_batches','SELECT')
     OR has_table_privilege('anon','public.inventory_batch_movements','SELECT')
     OR has_table_privilege('authenticated','public.inventory_batch_movements','SELECT') THEN
    RAISE EXCEPTION 'Batch ledger tables unexpectedly expose direct client SELECT privileges.';
  END IF;
  IF has_table_privilege('anon','public.payment_statement_imports','SELECT')
     OR has_table_privilege('authenticated','public.payment_statement_imports','SELECT')
     OR has_table_privilege('anon','public.payment_statement_lines','SELECT')
     OR has_table_privilege('authenticated','public.payment_statement_lines','SELECT')
     OR has_table_privilege('anon','public.payment_statement_matches','SELECT')
     OR has_table_privilege('authenticated','public.payment_statement_matches','SELECT') THEN
    RAISE EXCEPTION 'Payment statement reconciliation tables unexpectedly expose direct client SELECT privileges.';
  END IF;

  IF has_function_privilege('anon','public.shericeri_sync_sale_cart(jsonb,jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly has sale-cart sync execution privilege.';
  END IF;
  IF has_function_privilege('anon','public.shericeri_sync_sale_stock(jsonb,uuid,integer,integer)','EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly has sale-stock sync execution privilege.';
  END IF;
  IF has_function_privilege('anon','public.shericeri_list_product_batches(uuid,uuid)','EXECUTE')
     OR has_function_privilege('anon','public.shericeri_list_merchant_product_batches(uuid)','EXECUTE')
     OR has_function_privilege('anon','public.shericeri_update_product_batch(uuid,uuid,text,date,text)','EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly has batch RPC execution privilege.';
  END IF;

  IF has_function_privilege('anon','public.shericeri_import_payment_statement(jsonb,jsonb)','EXECUTE')
     OR has_function_privilege('anon','public.shericeri_list_payment_statement_imports(uuid)','EXECUTE')
     OR has_function_privilege('anon','public.shericeri_list_payment_statement_lines(uuid,uuid)','EXECUTE')
     OR has_function_privilege('anon','public.shericeri_get_payment_statement_match_candidates(uuid,uuid)','EXECUTE')
     OR has_function_privilege('anon','public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text)','EXECUTE')
     OR has_function_privilege('anon','public.shericeri_unmatch_payment_statement_line(uuid,uuid,text)','EXECUTE')
     OR has_function_privilege('anon','public.shericeri_complete_payment_statement_import(uuid,uuid,text)','EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly has mobile money reconciliation RPC execution privileges.';
  END IF;
  IF NOT has_function_privilege('authenticated','public.shericeri_list_product_batches(uuid,uuid)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.shericeri_list_merchant_product_batches(uuid)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.shericeri_update_product_batch(uuid,uuid,text,date,text)','EXECUTE') THEN
    RAISE EXCEPTION 'authenticated is missing batch RPC execution privileges.';
  END IF;
  IF NOT has_function_privilege('authenticated','public.shericeri_import_payment_statement(jsonb,jsonb)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.shericeri_list_payment_statement_imports(uuid)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.shericeri_list_payment_statement_lines(uuid,uuid)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.shericeri_get_payment_statement_match_candidates(uuid,uuid)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.shericeri_unmatch_payment_statement_line(uuid,uuid,text)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.shericeri_complete_payment_statement_import(uuid,uuid,text)','EXECUTE') THEN
    RAISE EXCEPTION 'authenticated is missing mobile money reconciliation RPC execution privileges.';
  END IF;
  IF NOT has_function_privilege('authenticated','public.shericeri_sync_sale_cart(jsonb,jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'authenticated is missing sale-cart sync execution privilege.';
  END IF;
  IF NOT has_function_privilege('authenticated','public.shericeri_sync_sale_stock(jsonb,uuid,integer,integer)','EXECUTE') THEN
    RAISE EXCEPTION 'authenticated is missing sale-stock sync execution privilege.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname IN ('sales','journal_entries','journal_lines')
      AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Expected append-only/audit protection triggers on financial records.';
  END IF;

  -- A schema-only snapshot must not contain merchant/business records.
  FOR r IN
    SELECT schemaname, tablename
    FROM pg_tables
    WHERE schemaname='public'
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I.%I LIMIT 1)',r.schemaname,r.tablename)
      INTO v_has_rows;
    IF v_has_rows THEN
      RAISE EXCEPTION 'Schema-only simulation unexpectedly contains rows in %.%.',r.schemaname,r.tablename;
    END IF;
  END LOOP;

  RAISE NOTICE 'PASS: % public base tables; all have RLS; core financial tables and protected RPCs exist; anon/authenticated grants are constrained; no public business rows were exported.',
    v_public_tables;
END $$;

-- Simulate an authenticated database role without an Auth identity/session.
SET ROLE authenticated;
DO $$
BEGIN
  IF private.user_can_access_merchant('00000000-0000-0000-0000-000000000000'::uuid,'view_dashboard')
       IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Unauthenticated role unexpectedly passed merchant authorization.';
  END IF;
  RAISE NOTICE 'PASS: authenticated database role without a verified Auth/device session is denied merchant access.';
END $$;
RESET ROLE;

DO $$
DECLARE
  v_helper regprocedure := 'private.user_can_access_merchant(uuid,text)'::regprocedure;
  v_overbroad integer;
BEGIN
  IF has_table_privilege('anon','public.team_login_attempts','SELECT')
     OR has_table_privilege('anon','public.team_login_attempts','INSERT')
     OR has_table_privilege('anon','public.team_login_attempts','UPDATE')
     OR has_table_privilege('anon','public.team_login_attempts','DELETE')
     OR has_table_privilege('authenticated','public.team_login_attempts','SELECT')
     OR has_table_privilege('authenticated','public.team_login_attempts','INSERT')
     OR has_table_privilege('authenticated','public.team_login_attempts','UPDATE')
     OR has_table_privilege('authenticated','public.team_login_attempts','DELETE') THEN
    RAISE EXCEPTION 'team_login_attempts must remain RPC-only and inaccessible to client roles.';
  END IF;
  IF NOT has_function_privilege('authenticated',v_helper,'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated must retain private.user_can_access_merchant for RLS policies.';
  END IF;
  IF has_function_privilege('anon',v_helper,'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute private.user_can_access_merchant.';
  END IF;
  SELECT count(*)::integer INTO v_overbroad
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='private' AND p.prokind='f' AND p.oid<>v_helper
    AND (has_function_privilege('anon',p.oid,'EXECUTE')
      OR has_function_privilege('authenticated',p.oid,'EXECUTE'));
  IF v_overbroad<>0 THEN
    RAISE EXCEPTION 'Found % private-schema functions with overbroad client execution grants.',v_overbroad;
  END IF;
  RAISE NOTICE 'PASS: private-schema functions are least-privilege; authenticated retains only the RLS helper.';
END $$;

\echo 'PASS: disposable schema/catalog simulation completed'
