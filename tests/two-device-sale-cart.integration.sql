-- Disposable PostgreSQL integration test for the real sale-cart RPC.
-- This file is run only after restoring the schema-only preview checkpoint in CI.
-- It seeds synthetic auth/device/merchant/product records; never run against hosted projects.

ALTER TABLE auth.users
  ADD COLUMN IF NOT EXISTS raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb;

BEGIN;

INSERT INTO auth.users (id, raw_user_meta_data)
VALUES ('20000000-0000-4000-8000-000000000001', '{"full_name":"AIBOSX Simulation Owner"}'::jsonb)
ON CONFLICT (id) DO UPDATE SET raw_user_meta_data=excluded.raw_user_meta_data;

INSERT INTO auth.sessions (id, user_id)
VALUES
  ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.merchants (id,user_id,name,shericeri_id,country,currency)
VALUES ('10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001',
        'AIBOSX disposable integration fixture',765432,'RW','RWF')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.merchant_device_sessions
  (merchant_id,user_id,session_id,device_id,device_name,platform)
VALUES
  ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
   '30000000-0000-4000-8000-000000000001','simulation-device-owner-01','Simulation Device One','CI'),
  ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
   '30000000-0000-4000-8000-000000000002','simulation-device-owner-02','Simulation Device Two','CI')
ON CONFLICT (merchant_id,session_id) DO NOTHING;

INSERT INTO public.chart_of_accounts
  (merchant_id,code,name,type,normal_balance,active)
VALUES
  ('10000000-0000-4000-8000-000000000001','1200','Inventory','asset','debit',true),
  ('10000000-0000-4000-8000-000000000001','3000','Owner equity','equity','credit',true)
ON CONFLICT (merchant_id,code) DO NOTHING;

SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',false);

INSERT INTO public.products
  (id,merchant_id,name,cat,cost,sell,stock,reorder,created_by,created_by_name)
VALUES
  ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Replay Integrity Item','Simulation',20,30,5,0,'20000000-0000-4000-8000-000000000001','Simulation Owner'),
  ('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Concurrency Race Item','Simulation',10,15,1,0,'20000000-0000-4000-8000-000000000001','Simulation Owner');

-- Opening-stock source journals satisfy the real deferred inventory integrity guards.
INSERT INTO public.journal_entries
  (merchant_id,entry_date,description,source_type,source_id,created_by,created_by_name)
VALUES
  ('10000000-0000-4000-8000-000000000001',current_date,'Simulation opening stock','product_opening_stock','40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Simulation Owner'),
  ('10000000-0000-4000-8000-000000000001',current_date,'Simulation opening stock','product_opening_stock','40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','Simulation Owner');

INSERT INTO public.journal_lines
  (merchant_id,journal_entry_id,account_id,debit,credit,memo,created_by,created_by_name)
SELECT '10000000-0000-4000-8000-000000000001',je.id,coa.id,
       CASE WHEN coa.code='1200' THEN p.stock*p.cost ELSE 0 END,
       CASE WHEN coa.code='3000' THEN p.stock*p.cost ELSE 0 END,
       'Disposable fixture opening stock',
       '20000000-0000-4000-8000-000000000001','Simulation Owner'
FROM public.products p
JOIN public.journal_entries je
  ON je.merchant_id=p.merchant_id AND je.source_type='product_opening_stock' AND je.source_id=p.id
JOIN public.chart_of_accounts coa
  ON coa.merchant_id=p.merchant_id AND coa.code IN ('1200','3000')
WHERE p.id IN (
  '40000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000002'
);

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',false);

DO $$
DECLARE
  v_result jsonb;
BEGIN
  v_result:=public.shericeri_sync_sale_cart(
    jsonb_build_array(jsonb_build_object(
      'id','50000000-0000-4000-8000-000000000001',
      'merchant_id','10000000-0000-4000-8000-000000000001',
      'product_id','40000000-0000-4000-8000-000000000001',
      'product_name_snapshot','Replay Integrity Item',
      'qty',1,'price',30,'cost',20,
      'created_at','2026-12-13T00:00:00Z',
      'transaction_id','60000000-0000-4000-8000-000000000001',
      'invoice_number','TEST-IDEMPOTENT-001','payment_method','cash',
      'created_by','20000000-0000-4000-8000-000000000001',
      'created_by_name','Simulation Owner'
    )),
    jsonb_build_array(jsonb_build_object(
      'product_id','40000000-0000-4000-8000-000000000001',
      'expected_server_stock',5,'local_stock',4,'qty',1
    ))
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true
     OR coalesce((v_result->>'already_recorded')::boolean,false) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Initial sale-cart RPC did not commit as a new sale: %',v_result;
  END IF;
END $$;

COMMIT;

-- A separate transaction models a lost HTTP response followed by a retry.
BEGIN;
DO $$
DECLARE
  v_sales jsonb;
  v_checks jsonb;
  v_result jsonb;
  v_error text;
BEGIN
  v_sales:=jsonb_build_array(jsonb_build_object(
    'id','50000000-0000-4000-8000-000000000001',
    'merchant_id','10000000-0000-4000-8000-000000000001',
    'product_id','40000000-0000-4000-8000-000000000001',
    'product_name_snapshot','Replay Integrity Item',
    'qty',1,'price',30,'cost',20,
    'created_at','2026-12-13T00:00:00Z',
    'transaction_id','60000000-0000-4000-8000-000000000001',
    'invoice_number','TEST-IDEMPOTENT-001','payment_method','cash',
    'created_by','20000000-0000-4000-8000-000000000001',
    'created_by_name','Simulation Owner'
  ));
  v_checks:=jsonb_build_array(jsonb_build_object(
    'product_id','40000000-0000-4000-8000-000000000001',
    'expected_server_stock',5,'local_stock',4,'qty',1
  ));

  v_result:=public.shericeri_sync_sale_cart(v_sales,v_checks);
  IF coalesce((v_result->>'already_recorded')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Exact retry was not recognized as already recorded: %',v_result;
  END IF;

  -- Reusing the same transaction and line IDs with a changed amount must not be
  -- accepted as an exact replay. The RPC must reject it with the explicit replay-conflict error.
  v_sales:=jsonb_set(v_sales,'{0,price}','31'::jsonb);
  BEGIN
    v_result:=public.shericeri_sync_sale_cart(v_sales,v_checks);
    RAISE EXCEPTION 'AIBOS_TEST_REPLAY_PAYLOAD_WAS_ACCEPTED';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
    IF v_error='AIBOS_TEST_REPLAY_PAYLOAD_WAS_ACCEPTED' THEN
      RAISE;
    END IF;
    IF v_error<>'Sale invoice replay payload does not match the existing server record' THEN
      RAISE EXCEPTION 'Unexpected replay conflict response: %',v_error;
    END IF;
  END;
END $$;
COMMIT;
RESET ROLE;

DO $$
DECLARE
  v_stock integer;
  v_sales integer;
  v_movements integer;
  v_revenue_entries integer;
  v_cogs_entries integer;
  v_journal_lines integer;
  v_cash_debit numeric;
  v_revenue_credit numeric;
  v_cogs_debit numeric;
  v_inventory_credit numeric;
BEGIN
  SELECT stock INTO v_stock FROM public.products
  WHERE id='40000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO v_sales FROM public.sales
  WHERE transaction_id='60000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO v_movements FROM public.inventory_movements
  WHERE movement_type='sale' AND source_id='60000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO v_revenue_entries FROM public.journal_entries
  WHERE merchant_id='10000000-0000-4000-8000-000000000001'
    AND source_type='sale'
    AND source_id='50000000-0000-4000-8000-000000000001'
    AND voided=false;
  SELECT count(*) INTO v_cogs_entries FROM public.journal_entries
  WHERE merchant_id='10000000-0000-4000-8000-000000000001'
    AND source_type='sale_cogs'
    AND source_id='50000000-0000-4000-8000-000000000001'
    AND voided=false;

  SELECT count(*),
    coalesce(sum(jl.debit) FILTER (WHERE coa.code='1000'),0),
    coalesce(sum(jl.credit) FILTER (WHERE coa.code='4000'),0),
    coalesce(sum(jl.debit) FILTER (WHERE coa.code='5000'),0),
    coalesce(sum(jl.credit) FILTER (WHERE coa.code='1200'),0)
  INTO v_journal_lines,v_cash_debit,v_revenue_credit,v_cogs_debit,v_inventory_credit
  FROM public.journal_lines jl
  JOIN public.journal_entries je
    ON je.id=jl.journal_entry_id AND je.merchant_id=jl.merchant_id
  JOIN public.chart_of_accounts coa
    ON coa.id=jl.account_id AND coa.merchant_id=jl.merchant_id
  WHERE je.merchant_id='10000000-0000-4000-8000-000000000001'
    AND je.source_id='50000000-0000-4000-8000-000000000001'
    AND je.source_type IN ('sale','sale_cogs')
    AND je.voided=false;

  IF v_stock<>4 OR v_sales<>1 OR v_movements<>1
     OR v_revenue_entries<>1 OR v_cogs_entries<>1 OR v_journal_lines<>4
     OR v_cash_debit<>30 OR v_revenue_credit<>30
     OR v_cogs_debit<>20 OR v_inventory_credit<>20 THEN
    RAISE EXCEPTION 'Sale accounting integrity failed: stock %, sales %, movements %, revenue journals %, COGS journals %, journal lines %, Dr Cash %, Cr Revenue %, Dr COGS %, Cr Inventory %',
      v_stock,v_sales,v_movements,v_revenue_entries,v_cogs_entries,v_journal_lines,
      v_cash_debit,v_revenue_credit,v_cogs_debit,v_inventory_credit;
  END IF;
  RAISE NOTICE 'PASS: actual sale-cart RPC posts once, exact retry is idempotent, changed-payload replay is rejected, stock remains reconciled, and balanced Dr Cash/Cr Revenue plus Dr COGS/Cr Inventory journals match the sale.';
END $$;
