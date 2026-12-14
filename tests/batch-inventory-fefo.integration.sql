-- Disposable PostgreSQL integration test for batch inventory and FEFO.
-- Run only after restoring the schema-only checkpoint in CI; all fixture rows are synthetic.

ALTER TABLE auth.users
  ADD COLUMN IF NOT EXISTS raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb;

INSERT INTO auth.users (id,raw_user_meta_data)
VALUES ('20000000-0000-4000-8000-000000000001','{"full_name":"AIBOSX Simulation Owner"}'::jsonb)
ON CONFLICT (id) DO UPDATE SET raw_user_meta_data=excluded.raw_user_meta_data;

INSERT INTO auth.sessions (id,user_id)
VALUES ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.suppliers
  (id,merchant_id,name,phone,email,created_by,created_by_name)
VALUES
  ('80000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   'AIBOSX FEFO Simulation Supplier','+250000000000',null,
   '20000000-0000-4000-8000-000000000001','Simulation Owner')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.chart_of_accounts
  (merchant_id,code,name,type,normal_balance,active)
VALUES
  ('10000000-0000-4000-8000-000000000001','2000','Accounts Payable','liability','credit',true)
ON CONFLICT (merchant_id,code) DO NOTHING;

SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',false);

INSERT INTO public.products
  (id,merchant_id,name,cat,cost,sell,stock,reorder,expiry_date,created_by,created_by_name)
VALUES
  ('40000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001',
   'FEFO Batch Test Item','Simulation',0,30,0,0,null,
   '20000000-0000-4000-8000-000000000001','Simulation Owner')
ON CONFLICT (id) DO NOTHING;

SET ROLE authenticated;
SET request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';
SET request.jwt.claims = '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}';

DO $$
DECLARE
  v_result jsonb;
  v_purchase jsonb;
  v_sale jsonb;
  v_checks jsonb;
  v_error text;
  v_stock integer;
  v_cost numeric;
  v_batch_count integer;
  v_batch_total integer;
  v_expiry date;
  v_early_remaining integer;
  v_late_remaining integer;
  v_expired_remaining integer;
  v_ordered_remaining integer;
  v_product_id uuid:='40000000-0000-4000-8000-000000000003';
  v_merchant_id uuid:='10000000-0000-4000-8000-000000000001';
  v_supplier_id uuid:='80000000-0000-4000-8000-000000000001';
  v_user_id uuid:='20000000-0000-4000-8000-000000000001';
BEGIN
  -- Receipt one: later expiry, lower cost.
  v_purchase:=jsonb_build_object(
    'id','90000000-0000-4000-8000-000000000001',
    'batch_id','a0000000-0000-4000-8000-000000000001',
    'merchant_id',v_merchant_id,'supplier_id',v_supplier_id,'product_id',v_product_id,
    'product_name_snapshot','FEFO Batch Test Item','qty',5,'unit_cost',10,'total',50,
    'batch_number','LOT-LATE','expiry_date','2027-01-31',
    'status','received','purchased_at','2026-12-13T00:00:00Z',
    'created_at','2026-12-13T00:00:00Z','created_by',v_user_id,
    'created_by_name','Simulation Owner'
  );
  v_result:=public.shericeri_sync_purchase_stock(v_purchase,v_product_id,0,0,5,10);
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'First batch receipt failed: %',v_result;
  END IF;

  -- Receipt two: earlier expiry, higher cost. FEFO must consume this first.
  v_purchase:=jsonb_build_object(
    'id','90000000-0000-4000-8000-000000000002',
    'batch_id','a0000000-0000-4000-8000-000000000002',
    'merchant_id',v_merchant_id,'supplier_id',v_supplier_id,'product_id',v_product_id,
    'product_name_snapshot','FEFO Batch Test Item','qty',3,'unit_cost',20,'total',60,
    'batch_number','LOT-EARLY','expiry_date','2026-12-31',
    'status','received','purchased_at','2026-12-13T00:00:00Z',
    'created_at','2026-12-13T00:00:00Z','created_by',v_user_id,
    'created_by_name','Simulation Owner'
  );
  v_result:=public.shericeri_sync_purchase_stock(v_purchase,v_product_id,5,10,8,13.75);
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Second batch receipt failed: %',v_result;
  END IF;

  -- Receipt three: already expired stock is recorded for traceability, but
  -- the sale allocator must never consume it.
  v_purchase:=jsonb_build_object(
    'id','90000000-0000-4000-8000-000000000003',
    'batch_id','a0000000-0000-4000-8000-000000000003',
    'merchant_id',v_merchant_id,'supplier_id',v_supplier_id,'product_id',v_product_id,
    'product_name_snapshot','FEFO Batch Test Item','qty',1,'unit_cost',12,'total',12,
    'batch_number','LOT-EXPIRED','expiry_date','2026-12-01',
    'status','received','purchased_at','2026-12-13T00:00:00Z',
    'created_at','2026-12-13T00:00:00Z','created_by',v_user_id,
    'created_by_name','Simulation Owner'
  );
  v_result:=public.shericeri_sync_purchase_stock(v_purchase,v_product_id,8,13.75,9,13.5556);
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Expired batch receipt failed: %',v_result;
  END IF;

  -- Exact purchase retry must not create a second batch.
  v_result:=public.shericeri_sync_purchase_stock(v_purchase,v_product_id,8,13.75,9,13.5556);
  -- The retry above is for receipt three; the server must report already recorded.
  IF coalesce((v_result->>'already_recorded')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Exact purchase retry was not idempotent: %',v_result;
  END IF;

  -- Same purchase ID with changed batch expiry must be rejected.
  v_purchase:=jsonb_set(v_purchase,'{expiry_date}','"2027-02-01"'::jsonb);
  BEGIN
    v_result:=public.shericeri_sync_purchase_stock(v_purchase,v_product_id,8,13.75,9,13.5556);
    RAISE EXCEPTION 'AIBOS_TEST_PURCHASE_BATCH_REPLAY_WAS_ACCEPTED';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_error=MESSAGE_TEXT;
    IF v_error='AIBOS_TEST_PURCHASE_BATCH_REPLAY_WAS_ACCEPTED' THEN RAISE; END IF;
    IF v_error<>'A purchase retry cannot change its supplier, product, quantity, unit cost or batch metadata' THEN
      RAISE EXCEPTION 'Unexpected purchase replay conflict: %',v_error;
    END IF;
  END;

  -- First sale: 6 units must consume 3 from LOT-EARLY, then 3 from LOT-LATE.
  v_sale:=jsonb_build_array(jsonb_build_object(
    'id','50000000-0000-4000-8000-000000000004',
    'merchant_id',v_merchant_id,'product_id',v_product_id,
    'product_name_snapshot','FEFO Batch Test Item',
    'qty',6,'price',30,'cost',13.5556,
    'created_at','2026-12-13T00:00:00Z',
    'transaction_id','60000000-0000-4000-8000-000000000004',
    'invoice_number','TEST-FEFO-001','payment_method','cash',
    'created_by',v_user_id,'created_by_name','Simulation Owner'
  ));
  v_checks:=jsonb_build_array(jsonb_build_object(
    'product_id',v_product_id,'expected_server_stock',9,'local_stock',3,'qty',6
  ));
  v_result:=public.shericeri_sync_sale_cart(v_sale,v_checks);
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'FEFO sale one failed: %',v_result;
  END IF;

  -- Second sale: only the two remaining unexpired units are sellable.
  v_sale:=jsonb_build_array(jsonb_build_object(
    'id','50000000-0000-4000-8000-000000000005',
    'merchant_id',v_merchant_id,'product_id',v_product_id,
    'product_name_snapshot','FEFO Batch Test Item',
    'qty',2,'price',30,'cost',13.5556,
    'created_at','2026-12-13T00:00:00Z',
    'transaction_id','60000000-0000-4000-8000-000000000005',
    'invoice_number','TEST-FEFO-002','payment_method','cash',
    'created_by',v_user_id,'created_by_name','Simulation Owner'
  ));
  v_checks:=jsonb_build_array(jsonb_build_object(
    'product_id',v_product_id,'expected_server_stock',3,'local_stock',1,'qty',2
  ));
  v_result:=public.shericeri_sync_sale_cart(v_sale,v_checks);
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'FEFO sale two failed: %',v_result;
  END IF;

  -- The remaining aggregate unit belongs only to an expired batch. Sale must fail
  -- atomically: no product decrement, sale row, movement or journal is committed.
  v_sale:=jsonb_build_array(jsonb_build_object(
    'id','50000000-0000-4000-8000-000000000006',
    'merchant_id',v_merchant_id,'product_id',v_product_id,
    'product_name_snapshot','FEFO Batch Test Item',
    'qty',1,'price',30,'cost',13.5556,
    'created_at','2026-12-13T00:00:00Z',
    'transaction_id','60000000-0000-4000-8000-000000000006',
    'invoice_number','TEST-FEFO-EXPIRED-001','payment_method','cash',
    'created_by',v_user_id,'created_by_name','Simulation Owner'
  ));
  v_checks:=jsonb_build_array(jsonb_build_object(
    'product_id',v_product_id,'expected_server_stock',1,'local_stock',0,'qty',1
  ));
  BEGIN
    PERFORM public.shericeri_sync_sale_cart(v_sale,v_checks);
    RAISE EXCEPTION 'AIBOS_TEST_EXPIRED_BATCH_WAS_SOLD';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_error=MESSAGE_TEXT;
    IF v_error='AIBOS_TEST_EXPIRED_BATCH_WAS_SOLD' THEN RAISE; END IF;
    IF position('Expired inventory cannot be sold' in v_error)=0 THEN
      RAISE EXCEPTION 'Unexpected expired-sale rejection: %',v_error;
    END IF;
  END;

  -- Void the second sale: the exact two units are restored to LOT-LATE, not to
  -- the expired batch or an arbitrary new batch.
  v_result:=public.shericeri_void_sale(
    v_merchant_id,
    '50000000-0000-4000-8000-000000000005',
    '60000000-0000-4000-8000-000000000005',
    'FEFO batch restoration simulation',
    'b0000000-0000-4000-8000-000000000005'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Sale void did not restore its batch allocation: %',v_result;
  END IF;

  -- Write off the expired unit. FEFO write-off consumes the expired batch first.
  v_result:=public.shericeri_adjust_product_stock(
    v_merchant_id,v_product_id,3,-1,
    'Write off expired FEFO simulation batch','writeoff',
    'c0000000-0000-4000-8000-000000000001'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Expired batch write-off failed: %',v_result;
  END IF;

  -- Ordered purchases keep their batch metadata and only create stock/batches
  -- when explicitly received.
  v_purchase:=jsonb_build_object(
    'id','90000000-0000-4000-8000-000000000004',
    'batch_id','a0000000-0000-4000-8000-000000000004',
    'merchant_id',v_merchant_id,'supplier_id',v_supplier_id,'product_id',v_product_id,
    'product_name_snapshot','FEFO Batch Test Item','qty',2,'unit_cost',15,'total',30,
    'batch_number','LOT-ORDERED','expiry_date','2027-03-01',
    'status','ordered','purchased_at','2026-12-13T00:00:00Z',
    'created_at','2026-12-13T00:00:00Z','created_by',v_user_id,
    'created_by_name','Simulation Owner'
  );
  v_result:=public.shericeri_sync_purchase_stock(v_purchase,v_product_id,null,null,null,null);
  IF coalesce((v_result->>'ordered')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Ordered purchase was not saved without stock: %',v_result;
  END IF;

  v_purchase:=jsonb_set(v_purchase,'{status}','"received"'::jsonb);
  v_result:=public.shericeri_sync_purchase_stock(v_purchase,v_product_id,2,13.5556,4,14.2778);
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Ordered-to-received transition failed: %',v_result;
  END IF;

  -- Batch metadata edits must be audited and update the derived product expiry.
  v_result:=public.shericeri_update_product_batch(
    v_merchant_id,'a0000000-0000-4000-8000-000000000004',
    'LOT-ORDERED-CORRECTED','2027-02-15','Correct supplier batch label'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Batch metadata update failed: %',v_result;
  END IF;

  v_result:=public.shericeri_list_product_batches(v_merchant_id,v_product_id);
  IF jsonb_typeof(v_result)<>'array' OR jsonb_array_length(v_result)<>4 THEN
    RAISE EXCEPTION 'Batch list RPC returned an unexpected batch count: %',v_result;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_result) x(value)
    WHERE x.value->>'batch_number'='LOT-ORDERED-CORRECTED'
      AND x.value->>'expiry_date'='2027-02-15'
  ) THEN
    RAISE EXCEPTION 'Batch list RPC did not return the updated batch metadata: %',v_result;
  END IF;

  -- A not-yet-received purchase already has a batch identity but no received
  -- batch. A supplier return must fail closed instead of consuming another lot.
  v_purchase:=jsonb_build_object(
    'id','90000000-0000-4000-8000-000000000005',
    'batch_id','a0000000-0000-4000-8000-000000000005',
    'merchant_id',v_merchant_id,'supplier_id',v_supplier_id,'product_id',v_product_id,
    'product_name_snapshot','FEFO Batch Test Item','qty',1,'unit_cost',15,'total',15,
    'batch_number','LOT-NOT-RECEIVED','expiry_date','2027-04-01',
    'status','ordered','purchased_at','2026-12-13T00:00:00Z',
    'created_at','2026-12-13T00:00:00Z','created_by',v_user_id,
    'created_by_name','Simulation Owner'
  );
  v_result:=public.shericeri_sync_purchase_stock(v_purchase,v_product_id,null,null,null,null);
  IF coalesce((v_result->>'ordered')::boolean,false) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Unreceived purchase fixture was not saved: %',v_result;
  END IF;

  BEGIN
    PERFORM public.shericeri_adjust_product_stock(
      v_merchant_id,v_product_id,4,-1,
      'Negative test: supplier return without original batch',
      'supplier_return','90000000-0000-4000-8000-000000000005'
    );
    RAISE EXCEPTION 'Supplier return incorrectly consumed stock from an unrelated batch';
  EXCEPTION WHEN others THEN
    IF position('original purchase batch is missing' IN lower(SQLERRM))=0 THEN RAISE; END IF;
  END;
  SELECT stock INTO v_stock FROM public.products
  WHERE id=v_product_id AND merchant_id=v_merchant_id;
  IF v_stock<>4 THEN
    RAISE EXCEPTION 'Rejected supplier return changed aggregate product stock: %',v_stock;
  END IF;

  -- The current generic supplier-return UI uses an adjustment ID rather than
  -- a purchase ID. That path must continue to use FEFO when no purchase row
  -- exists; the test subtransaction is intentionally rolled back.
  BEGIN
    v_result:=public.shericeri_adjust_product_stock(
      v_merchant_id,v_product_id,4,-1,
      'Simulation: generic supplier return without purchase link',
      'supplier_return','90000000-0000-4000-8000-000000000006'
    );
    IF coalesce((v_result->>'ok')::boolean,false) IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'Generic supplier return was rejected: %',v_result;
    END IF;
    RAISE EXCEPTION 'ROLLBACK_GENERIC_SUPPLIER_RETURN_SIMULATION';
  EXCEPTION WHEN others THEN
    IF SQLERRM<>'ROLLBACK_GENERIC_SUPPLIER_RETURN_SIMULATION' THEN RAISE; END IF;
  END;

  SELECT stock INTO v_stock FROM public.products
  WHERE id=v_product_id AND merchant_id=v_merchant_id;
  IF v_stock<>4 THEN
    RAISE EXCEPTION 'Rolled-back generic supplier return changed stock: %',v_stock;
  END IF;

END $$;

RESET ROLE;

-- Read the protected batch ledger as the disposable database owner after all
-- authenticated RPC behavior has been exercised.
DO $$
DECLARE
  v_stock integer;
  v_cost numeric;
  v_batch_count integer;
  v_batch_total integer;
  v_expiry date;
  v_early_remaining integer;
  v_late_remaining integer;
  v_expired_remaining integer;
  v_ordered_remaining integer;
  v_product_id uuid:='40000000-0000-4000-8000-000000000003';
  v_merchant_id uuid:='10000000-0000-4000-8000-000000000001';
BEGIN
  SELECT stock,cost,expiry_date INTO v_stock,v_cost,v_expiry
  FROM public.products WHERE id=v_product_id AND merchant_id=v_merchant_id;
  SELECT count(*)::integer,coalesce(sum(quantity_remaining),0)::integer
    INTO v_batch_count,v_batch_total
  FROM public.product_batches WHERE merchant_id=v_merchant_id AND product_id=v_product_id;
  SELECT quantity_remaining INTO v_early_remaining
  FROM public.product_batches WHERE purchase_id='90000000-0000-4000-8000-000000000002';
  SELECT quantity_remaining INTO v_late_remaining
  FROM public.product_batches WHERE purchase_id='90000000-0000-4000-8000-000000000001';
  SELECT quantity_remaining INTO v_expired_remaining
  FROM public.product_batches WHERE purchase_id='90000000-0000-4000-8000-000000000003';
  SELECT quantity_remaining INTO v_ordered_remaining
  FROM public.product_batches WHERE purchase_id='90000000-0000-4000-8000-000000000004';

  IF v_stock<>4 OR abs(v_cost-14.2778)>0.0001 OR v_batch_count<>4
     OR v_batch_total<>v_stock OR v_early_remaining<>0
     OR v_late_remaining<>2 OR v_expired_remaining<>0
     OR v_ordered_remaining<>2 OR v_expiry<>'2027-01-31'::date THEN
    RAISE EXCEPTION 'Batch/stock reconciliation failed: stock %, cost %, batches %, batch total %, early %, late %, expired %, ordered %, expiry %',
      v_stock,v_cost,v_batch_count,v_batch_total,v_early_remaining,v_late_remaining,
      v_expired_remaining,v_ordered_remaining,v_expiry;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.sales
    WHERE id='50000000-0000-4000-8000-000000000006'
  ) THEN
    RAISE EXCEPTION 'Expired sale unexpectedly left a committed sales row';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.inventory_batch_movements bm
    JOIN public.product_batches b ON b.id=bm.batch_id
    WHERE bm.source_type='sale'
      AND bm.source_id='60000000-0000-4000-8000-000000000004'
      AND b.purchase_id='90000000-0000-4000-8000-000000000002'
      AND bm.quantity_delta=-3
  ) THEN
    RAISE EXCEPTION 'FEFO did not consume the earliest-expiring batch first';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.inventory_batch_movements bm
    JOIN public.product_batches b ON b.id=bm.batch_id
    WHERE bm.source_type='sale'
      AND bm.source_id='60000000-0000-4000-8000-000000000004'
      AND b.purchase_id='90000000-0000-4000-8000-000000000001'
      AND bm.quantity_delta=-3
  ) THEN
    RAISE EXCEPTION 'FEFO did not continue into the next batch after the earliest batch was depleted';
  END IF;

  RAISE NOTICE 'PASS: purchase receipts create traceable batches; FEFO consumes earliest expiry first; expired stock is unsellable; sale void restores exact batches; write-off removes expired units; ordered purchase receipt and batch metadata audit work; batch totals equal aggregate stock.';
END $$;

COMMIT;
RESET ROLE;
