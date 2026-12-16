-- Serialize statement match/unmatch operations against completion and keep
-- completed imports read-only even when operations race across sessions.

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
  PERFORM 1 FROM public.payment_statement_imports i
    WHERE i.id=v_line.import_id AND i.merchant_id=p_merchant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment statement import was not found'; END IF;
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
    SELECT p.amount,p.reference,p.direction,p.payment_date INTO v_target_amount,v_target_reference,v_target_direction,v_target_date
    FROM public.payments p WHERE p.id=p_target_id AND p.merchant_id=p_merchant_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'The selected payment was not found for this business'; END IF;
    IF v_target_direction<>(CASE WHEN v_line.direction='in' THEN 'receipt' ELSE 'payment' END) THEN
      RAISE EXCEPTION 'Statement direction does not match the selected payment';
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

CREATE OR REPLACE FUNCTION public.shericeri_unmatch_payment_statement_line(p_merchant_id uuid,p_line_id uuid,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.payment_statement_matches%rowtype; v_import_id uuid; v_import_status text;
BEGIN
  IF NOT private.user_can_access_merchant(p_merchant_id,'manage_finance') THEN
    RAISE EXCEPTION 'Not authorized to reverse a reconciliation match';
  END IF;
  IF coalesce(length(trim(p_reason)),0)<3 THEN
    RAISE EXCEPTION 'A clear reason is required to unmatch a statement line';
  END IF;
  SELECT import_id INTO v_import_id FROM public.payment_statement_lines
  WHERE id=p_line_id AND merchant_id=p_merchant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment statement line was not found'; END IF;
  SELECT status INTO v_import_status FROM public.payment_statement_imports
  WHERE id=v_import_id AND merchant_id=p_merchant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment statement import was not found'; END IF;
  IF v_import_status='completed' THEN
    RAISE EXCEPTION 'Completed statement imports are read-only; reopen through an audited correction';
  END IF;
  SELECT * INTO v_match FROM public.payment_statement_matches
  WHERE merchant_id=p_merchant_id AND statement_line_id=p_line_id FOR UPDATE;
  IF NOT FOUND OR v_match.match_status<>'matched' THEN
    RETURN jsonb_build_object('ok',true,'already_unmatched',true);
  END IF;
  UPDATE public.payment_statement_matches
  SET match_status='unmatched',target_type=NULL,target_id=NULL,matched_amount=0,
    amount_difference=0,match_method=NULL,reason=NULL,matched_at=NULL,matched_by=NULL,
    matched_by_name=NULL,unmatched_at=now(),unmatched_by=auth.uid(),
    unmatch_reason=trim(p_reason),updated_at=now()
  WHERE id=v_match.id;
  UPDATE public.payment_statement_imports SET status='reviewing'
  WHERE id=v_import_id AND merchant_id=p_merchant_id;
  INSERT INTO public.audit_log(id,merchant_id,actor_user_id,action,entity_type,entity_id,reason,details,created_at)
  VALUES(gen_random_uuid(),p_merchant_id,auth.uid(),'unmatch','payment_statement_line',p_line_id,
    trim(p_reason),jsonb_build_object('previous_target_type',v_match.target_type,
      'previous_target_id',v_match.target_id,'previous_match_id',v_match.id),now());
  RETURN jsonb_build_object('ok',true,'unmatched',true);
END;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_complete_payment_statement_import(p_merchant_id uuid,p_import_id uuid,p_notes text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_total integer; v_matched integer; v_duplicates integer; v_opening numeric; v_closing numeric; v_movement numeric; v_variance numeric;
BEGIN
  IF NOT private.user_can_access_merchant(p_merchant_id,'manage_finance') THEN
    RAISE EXCEPTION 'Not authorized to complete payment statement reconciliation';
  END IF;
  PERFORM 1 FROM public.payment_statement_imports
  WHERE id=p_import_id AND merchant_id=p_merchant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment statement import was not found'; END IF;
  SELECT count(*)::integer INTO v_total FROM public.payment_statement_lines
  WHERE merchant_id=p_merchant_id AND import_id=p_import_id;
  SELECT duplicate_line_count,opening_balance,closing_balance INTO v_duplicates,v_opening,v_closing
  FROM public.payment_statement_imports WHERE id=p_import_id AND merchant_id=p_merchant_id;
  SELECT count(*)::integer INTO v_matched
  FROM public.payment_statement_lines l
  JOIN public.payment_statement_matches m
    ON m.merchant_id=l.merchant_id AND m.statement_line_id=l.id
  WHERE l.merchant_id=p_merchant_id AND l.import_id=p_import_id AND m.match_status='matched';
  IF coalesce(v_duplicates,0)>0 THEN
    RETURN jsonb_build_object('ok',false,'duplicate_count',v_duplicates,
      'message','Duplicate provider references must be resolved by correcting and reimporting the statement');
  END IF;
  IF v_total=0 OR v_matched<>v_total THEN
    RETURN jsonb_build_object('ok',false,'unmatched_count',greatest(v_total-v_matched,0),
      'message','Every imported statement line must be matched before completing reconciliation');
  END IF;
  IF v_opening IS NOT NULL AND v_closing IS NOT NULL THEN
    SELECT coalesce(sum(CASE WHEN direction='in' THEN net_amount ELSE -net_amount END),0)
    INTO v_movement FROM public.payment_statement_lines
    WHERE merchant_id=p_merchant_id AND import_id=p_import_id;
    v_variance:=v_closing-(v_opening+v_movement);
    IF abs(v_variance)>0.01 THEN
      RETURN jsonb_build_object('ok',false,'balance_variance',v_variance,
        'message','Statement opening and closing balances do not reconcile to the imported lines');
    END IF;
  END IF;
  UPDATE public.payment_statement_imports SET status='completed',
    notes=coalesce(nullif(trim(p_notes),''),notes)
  WHERE id=p_import_id AND merchant_id=p_merchant_id;
  INSERT INTO public.audit_log(id,merchant_id,actor_user_id,action,entity_type,entity_id,reason,details,created_at)
  VALUES(gen_random_uuid(),p_merchant_id,auth.uid(),'complete','payment_statement',p_import_id,
    'Statement reconciliation completed',jsonb_build_object('line_count',v_total,'matched_count',v_matched),now());
  RETURN jsonb_build_object('ok',true,'line_count',v_total,'matched_count',v_matched);
END;
$function$;

REVOKE ALL ON FUNCTION public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_unmatch_payment_statement_line(uuid,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_complete_payment_statement_import(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_unmatch_payment_statement_line(uuid,uuid,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_complete_payment_statement_import(uuid,uuid,text) TO authenticated,service_role;
