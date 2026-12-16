-- Preserve provider identity for Mobile Money customer credit repayments.
-- The original eight-argument receipt RPC remains available for older clients;
-- the nine-argument overload adds provider identity without changing journal logic.

ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS payment_provider text;
DO $constraint$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='payments_payment_provider_allowed_check'
    AND conrelid='public.payments'::regclass) THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_payment_provider_allowed_check
      CHECK (payment_provider IS NULL OR payment_provider IN ('mtn_momo','airtel_money'));
  END IF;
END;
$constraint$;

CREATE OR REPLACE FUNCTION public.shericeri_record_customer_receipt(
  p_payment_id uuid,p_merchant_id uuid,p_transaction_id uuid,p_amount numeric,
  p_method text,p_payment_date date,p_reference text,p_notes text,p_provider text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_existing_provider text; v_result jsonb;
BEGIN
  IF NOT (
    private.user_can_access_merchant(p_merchant_id,'create_sale')
    OR private.user_can_access_merchant(p_merchant_id,'manage_finance')
  ) THEN
    RAISE EXCEPTION 'Not authorized to record customer receipts';
  END IF;
  IF p_method IS NULL OR p_method NOT IN ('cash','momo')
     OR (p_method='momo' AND (p_provider IS NULL OR p_provider NOT IN ('mtn_momo','airtel_money')))
     OR (p_method='cash' AND p_provider IS NOT NULL) THEN
    RAISE EXCEPTION 'Customer receipt payment method or provider is invalid';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_merchant_id::text||':customer_receipt_payment_id:'||p_payment_id::text,0)
  );

  SELECT payment_provider INTO v_existing_provider
  FROM public.payments
  WHERE id=p_payment_id AND merchant_id=p_merchant_id
  FOR UPDATE;
  IF FOUND AND v_existing_provider IS NOT NULL
     AND v_existing_provider IS DISTINCT FROM p_provider THEN
    RAISE EXCEPTION 'Payment identifier is already used by another provider';
  END IF;

  v_result:=public.shericeri_record_customer_receipt(
    p_payment_id,p_merchant_id,p_transaction_id,p_amount,p_method,
    p_payment_date,p_reference,p_notes
  );

  UPDATE public.payments SET payment_provider=p_provider
  WHERE id=p_payment_id AND merchant_id=p_merchant_id;

  RETURN v_result;
END;
$function$;


CREATE OR REPLACE FUNCTION public.shericeri_get_payment_statement_match_candidates(p_merchant_id uuid,p_line_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_line public.payment_statement_lines%rowtype; v_base_date date; v_result jsonb;
BEGIN
  IF NOT (private.user_can_access_merchant(p_merchant_id,'view_finance')
       OR private.user_can_access_merchant(p_merchant_id,'manage_finance')) THEN
    RAISE EXCEPTION 'Not authorized to view reconciliation candidates';
  END IF;
  SELECT * INTO v_line FROM public.payment_statement_lines l
  WHERE l.id=p_line_id AND l.merchant_id=p_merchant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment statement line was not found'; END IF;
  v_base_date:=coalesce(v_line.transaction_at,v_line.posted_at)::date;

  WITH sales_tx AS (
    SELECT s.transaction_id,min(s.invoice_number) AS invoice_number,
      sum(s.qty::numeric*s.price) AS amount,max(s.payment_method) AS payment_method,
      max(s.payment_provider) AS payment_provider,max(s.payment_reference) AS payment_reference,
      max(s.customer_name_snapshot) AS customer_name,max(s.customer_phone_snapshot) AS customer_phone,
      min(s.created_at) AS transaction_at
    FROM public.sales s
    WHERE s.merchant_id=p_merchant_id AND s.transaction_id IS NOT NULL
      AND s.payment_method='momo' AND s.voided=false
    GROUP BY s.transaction_id
  ),
  candidates AS (
    SELECT 'sale_transaction'::text AS target_type,st.transaction_id AS target_id,
      coalesce(st.invoice_number,st.transaction_id::text) AS label,st.amount,
      least(abs(st.amount-v_line.amount),abs(st.amount-v_line.net_amount)) AS amount_difference,
      st.payment_method,st.payment_provider,st.payment_reference,st.customer_name,st.customer_phone,
      st.transaction_at,
      CASE WHEN st.payment_reference=v_line.external_reference THEN 'exact_reference'
           WHEN st.amount=v_line.amount OR st.amount=v_line.net_amount THEN 'exact_amount'
           WHEN nullif(regexp_replace(coalesce(st.customer_phone,''),'[^0-9]','','g'),'') IS NOT NULL
            AND nullif(regexp_replace(coalesce(v_line.counterparty_phone,''),'[^0-9]','','g'),'') IS NOT NULL
            AND right(regexp_replace(st.customer_phone,'[^0-9]','','g'),9)=right(regexp_replace(v_line.counterparty_phone,'[^0-9]','','g'),9)
           THEN 'phone_amount_date' ELSE 'close_amount' END AS match_quality,
      CASE WHEN st.payment_reference=v_line.external_reference THEN 0
           WHEN st.amount=v_line.amount OR st.amount=v_line.net_amount THEN 1
           WHEN nullif(regexp_replace(coalesce(st.customer_phone,''),'[^0-9]','','g'),'') IS NOT NULL
            AND nullif(regexp_replace(coalesce(v_line.counterparty_phone,''),'[^0-9]','','g'),'') IS NOT NULL
            AND right(regexp_replace(st.customer_phone,'[^0-9]','','g'),9)=right(regexp_replace(v_line.counterparty_phone,'[^0-9]','','g'),9)
           THEN 2 ELSE 3 END AS rank_order
    FROM sales_tx st
    WHERE v_line.direction='in'
      AND (st.payment_provider IS NULL OR st.payment_provider=v_line.provider)
      AND (st.payment_reference=v_line.external_reference
        OR abs(st.amount-v_line.amount)<=greatest(v_line.fee_amount,1)
        OR abs(st.amount-v_line.net_amount)<=greatest(v_line.fee_amount,1)
        OR (nullif(regexp_replace(coalesce(st.customer_phone,''),'[^0-9]','','g'),'') IS NOT NULL
          AND nullif(regexp_replace(coalesce(v_line.counterparty_phone,''),'[^0-9]','','g'),'') IS NOT NULL
          AND right(regexp_replace(st.customer_phone,'[^0-9]','','g'),9)=right(regexp_replace(v_line.counterparty_phone,'[^0-9]','','g'),9)
          AND least(abs(st.amount-v_line.amount),abs(st.amount-v_line.net_amount))<=greatest(v_line.fee_amount,1)))
      AND st.transaction_at::date BETWEEN v_base_date-3 AND v_base_date+3
      AND NOT EXISTS(SELECT 1 FROM public.payment_statement_matches pm
        WHERE pm.merchant_id=p_merchant_id AND pm.match_status='matched'
          AND pm.target_type='sale_transaction' AND pm.target_id=st.transaction_id
          AND pm.statement_line_id<>p_line_id)
    UNION ALL
    SELECT 'payment'::text,p.id,coalesce(p.reference,p.notes,p.source_type,'Payment'),
      p.amount,least(abs(p.amount-v_line.amount),abs(p.amount-v_line.net_amount)),
      NULL::text,p.payment_provider,p.reference,NULL::text,NULL::text,p.created_at,
      CASE WHEN p.reference=v_line.external_reference THEN 'exact_reference'
           WHEN p.amount=v_line.amount OR p.amount=v_line.net_amount THEN 'exact_amount'
           ELSE 'close_amount' END,
      CASE WHEN p.reference=v_line.external_reference THEN 0
           WHEN p.amount=v_line.amount OR p.amount=v_line.net_amount THEN 1 ELSE 2 END
    FROM public.payments p
    WHERE p.merchant_id=p_merchant_id
      AND p.direction=CASE WHEN v_line.direction='in' THEN 'receipt' ELSE 'payment' END
      AND (p.payment_provider IS NULL OR p.payment_provider=v_line.provider)
      AND (p.reference=v_line.external_reference
        OR abs(p.amount-v_line.amount)<=greatest(v_line.fee_amount,1)
        OR abs(p.amount-v_line.net_amount)<=greatest(v_line.fee_amount,1))
      AND p.payment_date BETWEEN v_base_date-3 AND v_base_date+3
      AND NOT EXISTS(SELECT 1 FROM public.payment_statement_matches pm
        WHERE pm.merchant_id=p_merchant_id AND pm.match_status='matched'
          AND pm.target_type='payment' AND pm.target_id=p.id
          AND pm.statement_line_id<>p_line_id)
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'target_type',c.target_type,'target_id',c.target_id,'label',c.label,
    'amount',c.amount,'amount_difference',c.amount_difference,'payment_method',c.payment_method,
    'payment_provider',c.payment_provider,'payment_reference',c.payment_reference,
    'customer_name',c.customer_name,'customer_phone',c.customer_phone,
    'transaction_at',c.transaction_at,'match_quality',c.match_quality
  ) ORDER BY c.rank_order,c.amount_difference,c.transaction_at DESC),'[]'::jsonb)
  INTO v_result FROM candidates c;
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_match_payment_statement_line(
  p_merchant_id uuid,p_line_id uuid,p_target_type text,p_target_id uuid,p_matched_amount numeric,p_reason text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_line public.payment_statement_lines%rowtype; v_target_amount numeric;
  v_target_reference text; v_target_provider text; v_target_method text;
  v_target_direction text; v_target_voided boolean; v_target_phone text;
  v_target_date date; v_base_date date; v_amount numeric;
  v_difference numeric; v_match_method text; v_reason text; v_match_id uuid; v_actor_name text;
BEGIN
  IF NOT private.user_can_access_merchant(p_merchant_id,'manage_finance') THEN
    RAISE EXCEPTION 'Not authorized to match payment statement lines';
  END IF;
  SELECT * INTO v_line FROM public.payment_statement_lines
  WHERE id=p_line_id AND merchant_id=p_merchant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment statement line was not found'; END IF;
  IF EXISTS(SELECT 1 FROM public.payment_statement_imports i
    WHERE i.id=v_line.import_id AND i.merchant_id=p_merchant_id AND i.status='completed') THEN
    RAISE EXCEPTION 'Completed statement imports are read-only; reopen through an audited correction';
  END IF;
  IF p_target_type NOT IN ('sale_transaction','payment') OR p_target_id IS NULL THEN
    RAISE EXCEPTION 'A valid reconciliation target is required';
  END IF;

  IF p_target_type='sale_transaction' THEN
    SELECT sum(s.qty::numeric*s.price),max(s.payment_reference),max(s.payment_provider),
      max(s.payment_method),bool_or(s.voided),max(s.customer_phone_snapshot),min(s.created_at)::date
    INTO v_target_amount,v_target_reference,v_target_provider,v_target_method,v_target_voided,v_target_phone,v_target_date
    FROM public.sales s WHERE s.merchant_id=p_merchant_id AND s.transaction_id=p_target_id;
    IF v_target_amount IS NULL OR v_target_voided OR v_target_method<>'momo' OR v_line.direction<>'in' THEN
      RAISE EXCEPTION 'The selected sale is not an active mobile money receipt';
    END IF;
    IF v_target_provider IS NOT NULL AND v_target_provider<>v_line.provider THEN
      RAISE EXCEPTION 'The selected sale belongs to a different mobile money provider';
    END IF;
  ELSE
    SELECT p.amount,p.reference,p.direction,p.payment_date,p.payment_provider INTO v_target_amount,v_target_reference,v_target_direction,v_target_date,v_target_provider
    FROM public.payments p WHERE p.id=p_target_id AND p.merchant_id=p_merchant_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'The selected payment was not found for this business'; END IF;
    IF v_target_direction<>(CASE WHEN v_line.direction='in' THEN 'receipt' ELSE 'payment' END) THEN
      RAISE EXCEPTION 'Statement direction does not match the selected payment';
    END IF;
    IF v_target_provider IS NOT NULL AND v_target_provider<>v_line.provider THEN
      RAISE EXCEPTION 'The selected payment belongs to a different mobile money provider';
    END IF;
  END IF;

  v_amount:=coalesce(p_matched_amount,least(v_line.amount,v_target_amount));
  IF v_amount<=0 OR v_amount>v_line.amount OR v_amount>v_target_amount THEN
    RAISE EXCEPTION 'Matched amount must be positive and cannot exceed either transaction amount';
  END IF;
  v_difference:=v_target_amount-v_line.amount;
  v_base_date:=coalesce(v_line.transaction_at,v_line.posted_at)::date;
  IF v_target_reference IS NOT NULL AND v_target_reference=v_line.external_reference THEN
    v_match_method:='exact_reference';
  ELSIF v_target_phone IS NOT NULL AND v_line.counterparty_phone IS NOT NULL
    AND right(regexp_replace(v_target_phone,'[^0-9]','','g'),9)=right(regexp_replace(v_line.counterparty_phone,'[^0-9]','','g'),9)
    AND abs(v_difference)<=greatest(v_line.fee_amount,1) AND abs(v_target_date-v_base_date)<=3 THEN
    v_match_method:='phone_amount_date';
  ELSIF abs(v_difference)<=greatest(v_line.fee_amount,1) AND abs(v_target_date-v_base_date)<=3 THEN
    v_match_method:='amount_date';
  ELSE v_match_method:='manual'; END IF;
  v_reason:=nullif(trim(p_reason),'');
  IF (v_match_method='manual' OR abs(v_difference)>greatest(v_line.fee_amount,1)
      OR abs(v_target_date-v_base_date)>3)
     AND coalesce(length(v_reason),0)<3 THEN
    RAISE EXCEPTION 'A reason is required for a manual match or material amount/date variance';
  END IF;
  IF v_reason IS NULL THEN
    v_reason:=CASE WHEN v_match_method='exact_reference'
      THEN 'Matched using the exact provider transaction reference'
      ELSE 'Matched using amount and transaction date' END;
  END IF;
  SELECT coalesce(nullif(u.raw_user_meta_data->>'full_name',''),
    nullif(u.raw_user_meta_data->>'name',''),'Authorized user')
  INTO v_actor_name FROM auth.users u WHERE u.id=auth.uid();

  INSERT INTO public.payment_statement_matches(
    merchant_id,statement_line_id,match_status,target_type,target_id,matched_amount,
    amount_difference,match_method,reason,matched_at,matched_by,matched_by_name,
    unmatched_at,unmatched_by,unmatch_reason,updated_at
  ) VALUES (
    p_merchant_id,p_line_id,'matched',p_target_type,p_target_id,v_amount,v_difference,
    v_match_method,v_reason,now(),auth.uid(),v_actor_name,NULL,NULL,NULL,now()
  )
  ON CONFLICT (merchant_id,statement_line_id) DO UPDATE SET
    match_status='matched',target_type=excluded.target_type,target_id=excluded.target_id,
    matched_amount=excluded.matched_amount,amount_difference=excluded.amount_difference,
    match_method=excluded.match_method,reason=excluded.reason,matched_at=now(),
    matched_by=auth.uid(),matched_by_name=v_actor_name,unmatched_at=NULL,
    unmatched_by=NULL,unmatch_reason=NULL,updated_at=now()
  RETURNING id INTO v_match_id;

  UPDATE public.payment_statement_imports SET status='reviewing'
  WHERE id=v_line.import_id AND merchant_id=p_merchant_id AND status<>'completed';
  INSERT INTO public.audit_log(id,merchant_id,actor_user_id,action,entity_type,entity_id,reason,details,created_at)
  VALUES(gen_random_uuid(),p_merchant_id,auth.uid(),'match','payment_statement_line',p_line_id,
    v_reason,jsonb_build_object('target_type',p_target_type,'target_id',p_target_id,
      'matched_amount',v_amount,'amount_difference',v_difference,'match_method',v_match_method),now());
  RETURN jsonb_build_object('ok',true,'match_id',v_match_id,'match_method',v_match_method,
    'matched_amount',v_amount,'amount_difference',v_difference);
END;
$function$;

REVOKE ALL ON FUNCTION public.shericeri_record_customer_receipt(uuid,uuid,uuid,numeric,text,date,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.shericeri_record_customer_receipt(uuid,uuid,uuid,numeric,text,date,text,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.shericeri_get_payment_statement_match_candidates(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.shericeri_get_payment_statement_match_candidates(uuid,uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text) TO authenticated,service_role;
