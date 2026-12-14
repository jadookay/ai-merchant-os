-- Disposable integration test for MTN MoMo / Airtel Money statement import and matching.
-- Uses only synthetic records in the disposable PostgreSQL replay environment.
-- Reconciliation records are audit-only and must never post accounting entries.

INSERT INTO public.chart_of_accounts
  (merchant_id,code,name,type,normal_balance,active)
VALUES
  ('10000000-0000-4000-8000-000000000001','1000','Cash on Hand','asset','debit',true),
  ('10000000-0000-4000-8000-000000000001','1020','Mobile Money Clearing','asset','debit',true),
  ('10000000-0000-4000-8000-000000000001','1100','Accounts Receivable','asset','debit',true)
ON CONFLICT (merchant_id,code) DO NOTHING;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',false);

DO $$
DECLARE
  v_sale jsonb;
  v_result jsonb;
  v_transaction_id uuid:='60000000-0000-4000-8000-000000000099';
  v_sale_id uuid:='70000000-0000-4000-8000-000000000099';
  v_merchant_id uuid:='10000000-0000-4000-8000-000000000001';
  v_product_id uuid:='40000000-0000-4000-8000-000000000003';
  v_credit_transaction_id uuid:='60000000-0000-4000-8000-000000000097';
  v_receipt_payment_id uuid:='80000000-0000-4000-8000-000000000099';
BEGIN
  v_sale:=jsonb_build_object(
    'id',v_sale_id,
    'merchant_id',v_merchant_id,
    'product_id',v_product_id,
    'product_name_snapshot','Batch FEFO Integration Item',
    'qty',1,'price',30,'cost',14.2778,
    'created_at','2026-12-13T10:00:00Z',
    'transaction_id',v_transaction_id,
    'invoice_number','INV-AIRTEL-001',
    'payment_method','momo',
    'payment_provider','airtel_money',
    'payment_reference','AIRTEL-REF-001',
    'customer_name_snapshot','AIBOSX Mobile Money Test',
    'customer_phone_snapshot','0788000001'
  );

  v_result:=public.shericeri_sync_sale_cart(
    jsonb_build_array(v_sale),
    jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'expected_server_stock',4,'local_stock',3,'qty',1
    ))
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Airtel-tagged POS sale failed: %',v_result;
  END IF;

  v_result:=public.shericeri_sync_sale_cart(
    jsonb_build_array(v_sale),
    jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'expected_server_stock',4,'local_stock',3,'qty',1
    ))
  );
  IF coalesce((v_result->>'already_recorded')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Exact mobile money sale replay was not idempotent: %',v_result;
  END IF;

  BEGIN
    v_result:=public.shericeri_sync_sale_cart(
      jsonb_build_array(v_sale||jsonb_build_object('payment_provider','mtn_momo')),
      jsonb_build_array(jsonb_build_object(
        'product_id',v_product_id,'expected_server_stock',4,'local_stock',3,'qty',1
      ))
    );
    RAISE EXCEPTION 'Changed provider metadata was incorrectly accepted on sale replay';
  EXCEPTION WHEN others THEN
    IF position('replay payload does not match' IN lower(SQLERRM))=0 THEN RAISE; END IF;
  END;

  -- A separate MTN MoMo sale proves the second provider is stored and replay-safe.
  v_sale:=jsonb_build_object(
    'id','70000000-0000-4000-8000-000000000098',
    'merchant_id',v_merchant_id,
    'product_id',v_product_id,
    'product_name_snapshot','Batch FEFO Integration Item',
    'qty',1,'price',25,'cost',14.2778,
    'created_at','2026-12-13T10:02:00Z',
    'transaction_id','60000000-0000-4000-8000-000000000098',
    'invoice_number','INV-MTN-001',
    'payment_method','momo',
    'payment_provider','mtn_momo',
    'payment_reference','MTN-REF-001',
    'customer_name_snapshot','AIBOSX MTN Simulation',
    'customer_phone_snapshot','0788000002'
  );
  v_result:=public.shericeri_sync_sale_cart(
    jsonb_build_array(v_sale),
    jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'expected_server_stock',3,'local_stock',2,'qty',1
    ))
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'MTN-tagged POS sale failed: %',v_result;
  END IF;
  v_result:=public.shericeri_sync_sale_cart(
    jsonb_build_array(v_sale),
    jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'expected_server_stock',3,'local_stock',2,'qty',1
    ))
  );
  IF coalesce((v_result->>'already_recorded')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Exact MTN sale replay was not idempotent: %',v_result;
  END IF;

  -- Create a credit invoice and record an Airtel repayment through the
  -- provider-aware receipt RPC. The original receipt journal is expected;
  -- subsequent statement matching must remain audit-only.
  v_sale:=jsonb_build_object(
    'id','70000000-0000-4000-8000-000000000097',
    'merchant_id',v_merchant_id,'product_id',v_product_id,
    'product_name_snapshot','Batch FEFO Integration Item',
    'qty',1,'price',20,'cost',14.2778,
    'created_at','2026-12-13T10:04:00Z',
    'transaction_id',v_credit_transaction_id,
    'invoice_number','INV-CREDIT-001','payment_method','credit',
    'credit_due_date','2026-12-20',
    'customer_name_snapshot','AIBOSX Credit Test',
    'customer_phone_snapshot','0788000003'
  );
  v_result:=public.shericeri_sync_sale_cart(
    jsonb_build_array(v_sale),
    jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'expected_server_stock',2,'local_stock',1,'qty',1
    ))
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Credit invoice setup failed: %',v_result;
  END IF;

  v_result:=public.shericeri_record_customer_receipt(
    v_receipt_payment_id,v_merchant_id,v_credit_transaction_id,15,
    'momo','2026-12-13','AIRTEL-CREDIT-RECEIPT-001',
    'Synthetic Airtel credit repayment','airtel_money'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE
     OR coalesce((v_result->>'already_recorded')::boolean,true) IS NOT FALSE THEN
    RAISE EXCEPTION 'Provider-aware customer repayment was not recorded: %',v_result;
  END IF;

  v_result:=public.shericeri_record_customer_receipt(
    v_receipt_payment_id,v_merchant_id,v_credit_transaction_id,15,
    'momo','2026-12-13','AIRTEL-CREDIT-RECEIPT-001',
    'Synthetic Airtel credit repayment','airtel_money'
  );
  IF coalesce((v_result->>'already_recorded')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Exact provider-aware repayment retry was not idempotent: %',v_result;
  END IF;

  BEGIN
    PERFORM public.shericeri_record_customer_receipt(
      v_receipt_payment_id,v_merchant_id,v_credit_transaction_id,15,
      'momo','2026-12-13','AIRTEL-CREDIT-RECEIPT-001',
      'Synthetic Airtel credit repayment','mtn_momo'
    );
    RAISE EXCEPTION 'Changed provider was accepted for an existing customer receipt';
  EXCEPTION WHEN others THEN
    IF position('another provider' IN lower(SQLERRM))=0 THEN RAISE; END IF;
  END;
END $$;

RESET ROLE;

DO $$
DECLARE
  v_count bigint;
BEGIN
  SELECT count(*) INTO v_count FROM public.journal_entries
  WHERE merchant_id='10000000-0000-4000-8000-000000000001';
  CREATE TEMP TABLE mobile_reconciliation_journal_baseline(journal_count bigint) ON COMMIT PRESERVE ROWS;
  INSERT INTO mobile_reconciliation_journal_baseline VALUES(v_count);
END $$;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',false);

DO $$
DECLARE
  v_merchant_id uuid:='10000000-0000-4000-8000-000000000001';
  v_transaction_id uuid:='60000000-0000-4000-8000-000000000099';
  v_import_id uuid:='a2000000-0000-4000-8000-000000000001';
  v_line_id uuid:='a3000000-0000-4000-8000-000000000001';
  v_duplicate_import_id uuid:='a2000000-0000-4000-8000-000000000002';
  v_mtn_import_id uuid:='a2000000-0000-4000-8000-000000000004';
  v_mtn_line_id uuid:='a3000000-0000-4000-8000-000000000002';
  v_mtn_transaction_id uuid:='60000000-0000-4000-8000-000000000098';
  v_receipt_payment_id uuid:='80000000-0000-4000-8000-000000000099';
  v_payment_line_id uuid:='a3000000-0000-4000-8000-000000000003';
  v_result jsonb;
  v_candidates jsonb;
  v_lines jsonb;
  v_imports jsonb;
BEGIN
  v_result:=public.shericeri_import_payment_statement(
    jsonb_build_object(
      'id',v_import_id,'merchant_id',v_merchant_id,'provider','airtel_money',
      'account_label','Airtel Merchant Wallet','period_start','2026-12-01',
      'period_end','2026-12-13','source_file_name','airtel-dec-2026.csv',
      'source_file_sha256',repeat('a',64),'currency','RWF','opening_balance',100,'closing_balance',145,
      'imported_by_name','AIBOSX Simulation Owner'
    ),
    jsonb_build_array(jsonb_build_object(
      'id',v_line_id,'external_reference','AIRTEL-REF-001',
      'transaction_at','2026-12-13T10:00:00Z','posted_at','2026-12-13T10:01:00Z',
      'direction','in','amount',30,'fee_amount',0,'net_amount',30,'currency','RWF',
      'counterparty_name','AIBOSX Mobile Money Test','counterparty_phone','0788000001',
      'description','POS receipt','provider_status','SUCCESS',
      'raw_payload',jsonb_build_object('provider_row','synthetic-001')
    ),jsonb_build_object(
      'id',v_payment_line_id,'external_reference','AIRTEL-CREDIT-RECEIPT-001',
      'transaction_at','2026-12-13T10:04:00Z','posted_at','2026-12-13T10:05:00Z',
      'direction','in','amount',15,'fee_amount',0,'net_amount',15,'currency','RWF',
      'counterparty_name','AIBOSX Credit Test','counterparty_phone','0788000003',
      'description','Airtel customer credit repayment','provider_status','SUCCESS',
      'raw_payload',jsonb_build_object('provider_row','synthetic-credit-repayment')
    ))
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE
     OR coalesce((v_result->>'imported_count')::integer,0)<>2 THEN
    RAISE EXCEPTION 'Airtel statement import failed: %',v_result;
  END IF;

  v_result:=public.shericeri_import_payment_statement(
    jsonb_build_object(
      'id','a2000000-0000-4000-8000-000000000003',
      'merchant_id',v_merchant_id,'provider','airtel_money',
      'source_file_name','airtel-dec-2026-copy.csv',
      'source_file_sha256',repeat('a',64),'currency','RWF'
    ),
    jsonb_build_array(jsonb_build_object(
      'external_reference','AIRTEL-REF-001','transaction_at','2026-12-13T10:00:00Z',
      'direction','in','amount',30,'fee_amount',0,'net_amount',30
    ))
  );
  IF coalesce((v_result->>'already_imported')::boolean,false) IS NOT TRUE
     OR (v_result->>'import_id')::uuid<>v_import_id THEN
    RAISE EXCEPTION 'Reimporting the same file hash was not idempotent: %',v_result;
  END IF;

  v_candidates:=public.shericeri_get_payment_statement_match_candidates(v_merchant_id,v_line_id);
  IF NOT EXISTS(
    SELECT 1 FROM jsonb_array_elements(v_candidates) x
    WHERE x->>'target_type'='sale_transaction'
      AND x->>'target_id'=v_transaction_id::text
      AND x->>'match_quality'='exact_reference'
  ) THEN
    RAISE EXCEPTION 'Exact Airtel reference did not identify the POS sale: %',v_candidates;
  END IF;

  v_result:=public.shericeri_match_payment_statement_line(
    v_merchant_id,v_line_id,'sale_transaction',v_transaction_id,30,
    'Exact Airtel provider transaction reference verified'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE
     OR v_result->>'match_method'<>'exact_reference' THEN
    RAISE EXCEPTION 'Exact reference reconciliation match failed: %',v_result;
  END IF;

  v_candidates:=public.shericeri_get_payment_statement_match_candidates(v_merchant_id,v_payment_line_id);
  IF NOT EXISTS(
    SELECT 1 FROM jsonb_array_elements(v_candidates) x
    WHERE x->>'target_type'='payment'
      AND x->>'target_id'=v_receipt_payment_id::text
      AND x->>'match_quality'='exact_reference'
  ) THEN
    RAISE EXCEPTION 'Airtel credit repayment reference did not identify its receipt payment: %',v_candidates;
  END IF;
  v_result:=public.shericeri_match_payment_statement_line(
    v_merchant_id,v_payment_line_id,'payment',v_receipt_payment_id,15,
    'Exact Airtel credit repayment reference verified'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE
     OR v_result->>'match_method'<>'exact_reference' THEN
    RAISE EXCEPTION 'Airtel credit repayment statement match failed: %',v_result;
  END IF;

  v_lines:=public.shericeri_list_payment_statement_lines(v_merchant_id,v_import_id);
  IF jsonb_array_length(v_lines)<>2
     OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_lines) x WHERE x->>'id'=v_line_id::text AND x->>'match_status'='matched')
     OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_lines) x WHERE x->>'id'=v_payment_line_id::text AND x->>'match_status'='matched') THEN
    RAISE EXCEPTION 'Statement line listing did not show both confirmed matches: %',v_lines;
  END IF;
  v_imports:=public.shericeri_list_payment_statement_imports(v_merchant_id);
  IF NOT EXISTS(
    SELECT 1 FROM jsonb_array_elements(v_imports) x
    WHERE x->>'id'=v_import_id::text AND (x->>'balance_variance')::numeric=0
  ) THEN
    RAISE EXCEPTION 'Statement opening/closing balance control did not reconcile: %',v_imports;
  END IF;

  v_result:=public.shericeri_unmatch_payment_statement_line(
    v_merchant_id,v_line_id,'Verified that the first match should be reversed for audit testing'
  );
  IF coalesce((v_result->>'unmatched')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Statement line unmatch did not complete: %',v_result;
  END IF;

  v_result:=public.shericeri_match_payment_statement_line(
    v_merchant_id,v_line_id,'sale_transaction',v_transaction_id,30,
    'Exact Airtel provider transaction reference re-confirmed'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Statement line rematch failed: %',v_result;
  END IF;

  v_result:=public.shericeri_complete_payment_statement_import(
    v_merchant_id,v_import_id,'All statement lines matched in disposable simulation'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Completed reconciliation was rejected: %',v_result;
  END IF;

  BEGIN
    PERFORM public.shericeri_unmatch_payment_statement_line(
      v_merchant_id,v_line_id,'Negative test: completed statements must be read-only'
    );
    RAISE EXCEPTION 'Unmatching a completed statement unexpectedly succeeded';
  EXCEPTION WHEN others THEN
    IF position('completed statement imports are read-only' IN lower(SQLERRM))=0 THEN RAISE; END IF;
  END;

  -- Import and reconcile the MTN MoMo statement independently.
  v_result:=public.shericeri_import_payment_statement(
    jsonb_build_object(
      'id',v_mtn_import_id,'merchant_id',v_merchant_id,'provider','mtn_momo',
      'account_label','MTN MoMo Merchant Wallet','period_start','2026-12-01',
      'period_end','2026-12-13','source_file_name','mtn-dec-2026.csv',
      'source_file_sha256',repeat('c',64),'currency','RWF',
      'opening_balance',200,'closing_balance',225,
      'imported_by_name','AIBOSX Simulation Owner'
    ),
    jsonb_build_array(jsonb_build_object(
      'id',v_mtn_line_id,'external_reference','MTN-REF-001',
      'transaction_at','2026-12-13T10:02:00Z','posted_at','2026-12-13T10:03:00Z',
      'direction','in','amount',25,'fee_amount',0,'net_amount',25,'currency','RWF',
      'counterparty_name','AIBOSX MTN Simulation','counterparty_phone','0788000002',
      'description','MTN MoMo POS receipt','provider_status','SUCCESS',
      'raw_payload',jsonb_build_object('provider_row','synthetic-mtn-001')
    ))
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE
     OR coalesce((v_result->>'imported_count')::integer,0)<>1 THEN
    RAISE EXCEPTION 'MTN statement import failed: %',v_result;
  END IF;

  v_candidates:=public.shericeri_get_payment_statement_match_candidates(v_merchant_id,v_mtn_line_id);
  IF NOT EXISTS(
    SELECT 1 FROM jsonb_array_elements(v_candidates) x
    WHERE x->>'target_type'='sale_transaction'
      AND x->>'target_id'=v_mtn_transaction_id::text
      AND x->>'match_quality'='exact_reference'
  ) THEN
    RAISE EXCEPTION 'Exact MTN reference did not identify its POS sale: %',v_candidates;
  END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(v_candidates) x
    WHERE x->>'target_type'='payment' AND x->>'target_id'=v_receipt_payment_id::text
  ) THEN
    RAISE EXCEPTION 'MTN candidates incorrectly included an Airtel customer repayment: %',v_candidates;
  END IF;
  BEGIN
    PERFORM public.shericeri_match_payment_statement_line(
      v_merchant_id,v_mtn_line_id,'payment',v_receipt_payment_id,15,
      'Negative test: do not match an MTN statement to an Airtel repayment'
    );
    RAISE EXCEPTION 'An MTN statement line was incorrectly matched to an Airtel repayment';
  EXCEPTION WHEN others THEN
    IF position('different mobile money provider' IN lower(SQLERRM))=0 THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.shericeri_match_payment_statement_line(
      v_merchant_id,v_mtn_line_id,'sale_transaction',v_transaction_id,25,
      'Negative test: do not match an MTN statement to an Airtel sale'
    );
    RAISE EXCEPTION 'An MTN statement line was incorrectly matched to an Airtel sale';
  EXCEPTION WHEN others THEN
    IF position('different mobile money provider' IN lower(SQLERRM))=0 THEN RAISE; END IF;
  END;

  v_result:=public.shericeri_match_payment_statement_line(
    v_merchant_id,v_mtn_line_id,'sale_transaction',v_mtn_transaction_id,25,
    'Exact MTN MoMo provider transaction reference verified'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE
     OR v_result->>'match_method'<>'exact_reference' THEN
    RAISE EXCEPTION 'Exact MTN reference reconciliation match failed: %',v_result;
  END IF;

  v_result:=public.shericeri_complete_payment_statement_import(
    v_merchant_id,v_mtn_import_id,'MTN statement fully matched in disposable simulation'
  );
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'MTN reconciliation completion was rejected: %',v_result;
  END IF;

  v_result:=public.shericeri_import_payment_statement(
    jsonb_build_object(
      'id',v_duplicate_import_id,'merchant_id',v_merchant_id,'provider','airtel_money',
      'source_file_name','airtel-later-period.csv','source_file_sha256',repeat('b',64),
      'currency','RWF'
    ),
    jsonb_build_array(jsonb_build_object(
      'external_reference','AIRTEL-REF-001','transaction_at','2026-12-13T10:00:00Z',
      'direction','in','amount',30,'fee_amount',0,'net_amount',30
    ))
  );
  IF coalesce((v_result->>'imported_count')::integer,-1)<>0
     OR coalesce((v_result->>'duplicate_count')::integer,-1)<>1 THEN
    RAISE EXCEPTION 'Duplicate provider reference was not detected: %',v_result;
  END IF;

  v_imports:=public.shericeri_list_payment_statement_imports(v_merchant_id);
  IF jsonb_array_length(v_imports)<2 THEN
    RAISE EXCEPTION 'Statement import history did not return both import attempts';
  END IF;

  RAISE NOTICE 'PASS: Airtel provider metadata persists on POS sales; replay rejects changed provider payloads; statement file import is idempotent; duplicate references are detected; exact-reference matching, unmatching, rematching and completion work.';
END $$;

RESET ROLE;

DO $$
DECLARE
  v_before bigint;
  v_after bigint;
  v_provider text;
  v_reference text;
BEGIN
  SELECT journal_count INTO v_before FROM mobile_reconciliation_journal_baseline;
  SELECT count(*) INTO v_after FROM public.journal_entries
  WHERE merchant_id='10000000-0000-4000-8000-000000000001';
  IF v_after<>v_before THEN
    RAISE EXCEPTION 'Statement import and reconciliation changed journal count from % to %',v_before,v_after;
  END IF;
  SELECT payment_provider,payment_reference INTO v_provider,v_reference
  FROM public.sales
  WHERE id='70000000-0000-4000-8000-000000000099';
  IF v_provider<>'airtel_money' OR v_reference<>'AIRTEL-REF-001' THEN
    RAISE EXCEPTION 'Airtel provider metadata was not stored on the POS sale';
  END IF;
  SELECT payment_provider,payment_reference INTO v_provider,v_reference
  FROM public.sales
  WHERE id='70000000-0000-4000-8000-000000000098';
  IF v_provider<>'mtn_momo' OR v_reference<>'MTN-REF-001' THEN
    RAISE EXCEPTION 'MTN provider metadata was not stored on the POS sale';
  END IF;
  SELECT payment_provider,reference INTO v_provider,v_reference
  FROM public.payments
  WHERE id='80000000-0000-4000-8000-000000000099';
  IF v_provider<>'airtel_money' OR v_reference<>'AIRTEL-CREDIT-RECEIPT-001' THEN
    RAISE EXCEPTION 'Airtel provider identity or transaction reference was not stored on the customer repayment';
  END IF;
  RAISE NOTICE 'PASS: MTN/Airtel POS and customer repayment metadata, idempotent retries, provider-isolated reconciliation, audit-only matching and no-journal reconciliation invariants all hold.';
END $$;
