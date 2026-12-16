-- Forward-only hardening for the mobile money statement reconciliation subsystem.
-- Adds statement balance control, immutable imported lines, safer deduplication,
-- provider/phone-assisted matching and audited completion safeguards.

ALTER TABLE public.payment_statement_imports
  ADD COLUMN IF NOT EXISTS opening_balance numeric CHECK (opening_balance IS NULL OR opening_balance>=0),
  ADD COLUMN IF NOT EXISTS closing_balance numeric CHECK (closing_balance IS NULL OR closing_balance>=0);

ALTER TABLE public.payment_statement_imports
  ADD CONSTRAINT payment_statement_imports_balance_pair_check
  CHECK ((opening_balance IS NULL AND closing_balance IS NULL)
      OR (opening_balance IS NOT NULL AND closing_balance IS NOT NULL));

CREATE OR REPLACE FUNCTION private.prevent_payment_statement_line_mutation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  RAISE EXCEPTION 'Imported payment statement lines are immutable; correct the source file and reimport.';
END;
$function$;

REVOKE ALL ON FUNCTION private.prevent_payment_statement_line_mutation() FROM PUBLIC,anon,authenticated,service_role;
DROP TRIGGER IF EXISTS payment_statement_lines_immutable ON public.payment_statement_lines;
CREATE TRIGGER payment_statement_lines_immutable
  BEFORE UPDATE OR DELETE ON public.payment_statement_lines
  FOR EACH ROW EXECUTE FUNCTION private.prevent_payment_statement_line_mutation();

CREATE OR REPLACE FUNCTION private.prevent_payment_statement_line_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  RAISE EXCEPTION 'Imported payment statement lines are immutable; correct the source file and reimport.';
END;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_import_payment_statement(p_import jsonb,p_lines jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_merchant_id uuid; v_provider text; v_import_id uuid; v_existing_import_id uuid;
  v_file_hash text; v_file_name text; v_currency text; v_line jsonb; v_line_id uuid;
  v_inserted_line_id uuid; v_inserted_import_id uuid; v_external_reference text; v_direction text; v_amount numeric;
  v_fee numeric; v_net numeric; v_transaction_at timestamptz; v_posted_at timestamptz;
  v_imported integer:=0; v_duplicates integer:=0; v_actor_name text;
  v_merchant_currency text; v_line_currency text;
  v_opening_balance numeric; v_closing_balance numeric;
BEGIN
  IF p_import IS NULL OR jsonb_typeof(p_import)<>'object' OR p_lines IS NULL
     OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)<1
     OR jsonb_array_length(p_lines)>5000 THEN
    RAISE EXCEPTION 'A statement import requires a valid header and between 1 and 5000 normalized lines';
  END IF;
  v_merchant_id:=nullif(p_import->>'merchant_id','')::uuid;
  v_provider:=lower(trim(coalesce(p_import->>'provider','')));
  v_import_id:=coalesce(nullif(p_import->>'id','')::uuid,gen_random_uuid());
  v_file_hash:=lower(trim(coalesce(p_import->>'source_file_sha256','')));
  v_file_name:=nullif(trim(p_import->>'source_file_name'),'');
  v_currency:=upper(coalesce(nullif(trim(p_import->>'currency'),''),'RWF'));
  v_opening_balance:=nullif(p_import->>'opening_balance','')::numeric;
  v_closing_balance:=nullif(p_import->>'closing_balance','')::numeric;
  IF v_merchant_id IS NULL OR v_provider NOT IN ('mtn_momo','airtel_money')
     OR v_file_name IS NULL OR v_file_hash !~ '^[0-9a-f]{64}$' OR length(v_currency)<>3 THEN
    RAISE EXCEPTION 'Statement import identity, provider, file hash, filename or currency is invalid';
  END IF;
  IF NOT private.user_can_access_merchant(v_merchant_id,'manage_finance') THEN
    RAISE EXCEPTION 'Not authorized to import mobile money statements';
  END IF;
  SELECT upper(coalesce(currency,'RWF')) INTO v_merchant_currency
  FROM public.merchants WHERE id=v_merchant_id;
  IF NOT FOUND OR v_merchant_currency<>v_currency THEN
    RAISE EXCEPTION 'Statement currency must match the merchant accounting currency (%)',v_merchant_currency;
  END IF;
  IF (v_opening_balance IS NULL)<>(v_closing_balance IS NULL)
     OR coalesce(v_opening_balance,0)<0 OR coalesce(v_closing_balance,0)<0 THEN
    RAISE EXCEPTION 'Opening and closing balances must both be supplied and non-negative, or both omitted';
  END IF;
  SELECT coalesce(nullif(u.raw_user_meta_data->>'full_name',''),
                  nullif(u.raw_user_meta_data->>'name',''),'Authorized user')
  INTO v_actor_name FROM auth.users u WHERE u.id=auth.uid();

  INSERT INTO public.payment_statement_imports(
    id,merchant_id,provider,account_label,period_start,period_end,source_file_name,
    source_file_sha256,currency,opening_balance,closing_balance,status,notes,imported_by,imported_by_name
  ) VALUES (
    v_import_id,v_merchant_id,v_provider,nullif(trim(p_import->>'account_label'),''),
    nullif(p_import->>'period_start','')::date,nullif(p_import->>'period_end','')::date,
    v_file_name,v_file_hash,v_currency,v_opening_balance,v_closing_balance,'imported',nullif(trim(p_import->>'notes'),''),
    auth.uid(),v_actor_name
  )
  ON CONFLICT (merchant_id,provider,source_file_sha256) DO NOTHING
  RETURNING id INTO v_inserted_import_id;
  IF v_inserted_import_id IS NULL THEN
    SELECT id INTO v_existing_import_id FROM public.payment_statement_imports
    WHERE merchant_id=v_merchant_id AND provider=v_provider AND source_file_sha256=v_file_hash;
    RETURN jsonb_build_object('ok',true,'already_imported',true,'import_id',v_existing_import_id);
  END IF;
  v_import_id:=v_inserted_import_id;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines) AS x(value)
  LOOP
    v_external_reference:=nullif(trim(v_line->>'external_reference'),'');
    v_direction:=lower(trim(coalesce(v_line->>'direction','')));
    v_amount:=nullif(v_line->>'amount','')::numeric;
    v_fee:=coalesce(nullif(v_line->>'fee_amount','')::numeric,0);
    v_transaction_at:=coalesce(nullif(v_line->>'transaction_at','')::timestamptz,
                               nullif(v_line->>'posted_at','')::timestamptz);
    v_posted_at:=nullif(v_line->>'posted_at','')::timestamptz;
    v_line_currency:=upper(coalesce(nullif(trim(v_line->>'currency'),''),v_currency));
    IF v_line_currency<>v_currency OR length(v_line_currency)<>3 THEN
      RAISE EXCEPTION 'All statement lines must use the import currency (%)',v_currency;
    END IF;
    IF v_direction NOT IN ('in','out') OR v_amount IS NULL OR v_amount<=0
       OR v_fee<0 OR v_transaction_at IS NULL THEN
      RAISE EXCEPTION 'A statement line has invalid direction, amount, fee or transaction date';
    END IF;
    v_net:=coalesce(nullif(v_line->>'net_amount','')::numeric,
      CASE WHEN v_direction='in' THEN v_amount-v_fee ELSE v_amount+v_fee END);
    IF v_net<0 THEN RAISE EXCEPTION 'A statement line net amount cannot be negative'; END IF;
    v_line_id:=coalesce(nullif(v_line->>'id','')::uuid,gen_random_uuid());
    v_inserted_line_id:=NULL;
    INSERT INTO public.payment_statement_lines(
      id,merchant_id,import_id,provider,external_reference,transaction_at,posted_at,
      direction,amount,fee_amount,net_amount,currency,counterparty_name,counterparty_phone,
      description,provider_status,raw_payload,line_fingerprint
    ) VALUES (
      v_line_id,v_merchant_id,v_import_id,v_provider,v_external_reference,
      v_transaction_at,v_posted_at,v_direction,v_amount,v_fee,v_net,
      v_line_currency,
      nullif(trim(v_line->>'counterparty_name'),''),nullif(trim(v_line->>'counterparty_phone'),''),
      nullif(trim(v_line->>'description'),''),nullif(trim(v_line->>'provider_status'),''),
      coalesce(v_line->'raw_payload',v_line),md5(v_line::text)
    )
    ON CONFLICT (merchant_id,provider,external_reference)
      WHERE external_reference IS NOT NULL DO NOTHING
    RETURNING id INTO v_inserted_line_id;
    IF v_inserted_line_id IS NULL THEN v_duplicates:=v_duplicates+1;
    ELSE v_imported:=v_imported+1; END IF;
  END LOOP;

  UPDATE public.payment_statement_imports
  SET imported_line_count=v_imported,duplicate_line_count=v_duplicates,
      status=CASE WHEN v_imported>0 THEN 'reviewing' ELSE 'imported' END
  WHERE id=v_import_id AND merchant_id=v_merchant_id;

  INSERT INTO public.audit_log(id,merchant_id,actor_user_id,action,entity_type,entity_id,reason,details,created_at)
  VALUES(gen_random_uuid(),v_merchant_id,auth.uid(),'import','payment_statement',v_import_id,
    'Mobile money statement imported',
    jsonb_build_object('provider',v_provider,'source_file_name',v_file_name,
      'source_file_sha256',v_file_hash,'imported_line_count',v_imported,
      'duplicate_line_count',v_duplicates),now());

  RETURN jsonb_build_object('ok',true,'already_imported',false,'import_id',v_import_id,
    'imported_count',v_imported,'duplicate_count',v_duplicates);
END;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_list_payment_statement_imports(p_merchant_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_result jsonb;
BEGIN
  IF NOT (private.user_can_access_merchant(p_merchant_id,'view_finance')
       OR private.user_can_access_merchant(p_merchant_id,'manage_finance')) THEN
    RAISE EXCEPTION 'Not authorized to view payment statement imports';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',i.id,'merchant_id',i.merchant_id,'provider',i.provider,'account_label',i.account_label,
    'period_start',i.period_start,'period_end',i.period_end,'source_file_name',i.source_file_name,
    'currency',i.currency,'opening_balance',i.opening_balance,'closing_balance',i.closing_balance,
    'balance_variance',CASE WHEN i.opening_balance IS NULL THEN NULL ELSE i.closing_balance-(i.opening_balance+coalesce(m.net_movement,0)) END,
    'imported_line_count',i.imported_line_count,
    'duplicate_line_count',i.duplicate_line_count,'status',i.status,'notes',i.notes,
    'imported_at',i.imported_at,'imported_by_name',i.imported_by_name,
    'matched_count',coalesce(m.matched_count,0),
    'unmatched_count',greatest(i.imported_line_count-coalesce(m.matched_count,0),0)
  ) ORDER BY i.imported_at DESC),'[]'::jsonb)
  INTO v_result
  FROM public.payment_statement_imports i
  LEFT JOIN LATERAL (
    SELECT count(*) FILTER (WHERE pm.match_status='matched')::integer AS matched_count,
      coalesce(sum(CASE WHEN l.direction='in' THEN l.net_amount ELSE -l.net_amount END),0) AS net_movement
    FROM public.payment_statement_lines l
    LEFT JOIN public.payment_statement_matches pm
      ON pm.merchant_id=l.merchant_id AND pm.statement_line_id=l.id
    WHERE l.merchant_id=i.merchant_id AND l.import_id=i.id
  ) m ON true
  WHERE i.merchant_id=p_merchant_id;
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_list_payment_statement_lines(p_merchant_id uuid,p_import_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_result jsonb;
BEGIN
  IF NOT (private.user_can_access_merchant(p_merchant_id,'view_finance')
       OR private.user_can_access_merchant(p_merchant_id,'manage_finance')) THEN
    RAISE EXCEPTION 'Not authorized to view payment statement lines';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.payment_statement_imports i
    WHERE i.id=p_import_id AND i.merchant_id=p_merchant_id) THEN
    RAISE EXCEPTION 'Payment statement import was not found';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',l.id,'merchant_id',l.merchant_id,'import_id',l.import_id,'provider',l.provider,
    'external_reference',l.external_reference,'transaction_at',l.transaction_at,
    'posted_at',l.posted_at,'direction',l.direction,'amount',l.amount,
    'fee_amount',l.fee_amount,'net_amount',l.net_amount,'currency',l.currency,
    'counterparty_name',l.counterparty_name,'counterparty_phone',l.counterparty_phone,
    'description',l.description,'provider_status',l.provider_status,
    'match_status',coalesce(m.match_status,'unmatched'),'target_type',m.target_type,
    'target_id',m.target_id,'matched_amount',coalesce(m.matched_amount,0),
    'amount_difference',coalesce(m.amount_difference,0),'match_method',m.match_method,
    'match_reason',m.reason,'unmatch_reason',m.unmatch_reason
  ) ORDER BY l.transaction_at,l.id),'[]'::jsonb)
  INTO v_result
  FROM public.payment_statement_lines l
  LEFT JOIN public.payment_statement_matches m
    ON m.merchant_id=l.merchant_id AND m.statement_line_id=l.id
  WHERE l.merchant_id=p_merchant_id AND l.import_id=p_import_id;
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
      NULL::text,NULL::text,p.reference,NULL::text,NULL::text,p.created_at,
      CASE WHEN p.reference=v_line.external_reference THEN 'exact_reference'
           WHEN p.amount=v_line.amount OR p.amount=v_line.net_amount THEN 'exact_amount'
           ELSE 'close_amount' END,
      CASE WHEN p.reference=v_line.external_reference THEN 0
           WHEN p.amount=v_line.amount OR p.amount=v_line.net_amount THEN 1 ELSE 2 END
    FROM public.payments p
    WHERE p.merchant_id=p_merchant_id
      AND p.direction=CASE WHEN v_line.direction='in' THEN 'receipt' ELSE 'payment' END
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
DECLARE v_match public.payment_statement_matches%rowtype;
BEGIN
  IF NOT private.user_can_access_merchant(p_merchant_id,'manage_finance') THEN
    RAISE EXCEPTION 'Not authorized to reverse a reconciliation match';
  END IF;
  IF coalesce(length(trim(p_reason)),0)<3 THEN
    RAISE EXCEPTION 'A clear reason is required to unmatch a statement line';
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
  WHERE id=(SELECT import_id FROM public.payment_statement_lines WHERE id=p_line_id)
    AND merchant_id=p_merchant_id;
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
  IF NOT EXISTS(SELECT 1 FROM public.payment_statement_imports
    WHERE id=p_import_id AND merchant_id=p_merchant_id) THEN
    RAISE EXCEPTION 'Payment statement import was not found';
  END IF;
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


REVOKE ALL ON FUNCTION private.prevent_payment_statement_line_mutation() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.shericeri_import_payment_statement(jsonb,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_list_payment_statement_imports(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_list_payment_statement_lines(uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_get_payment_statement_match_candidates(uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_unmatch_payment_statement_line(uuid,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_complete_payment_statement_import(uuid,uuid,text) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.shericeri_import_payment_statement(jsonb,jsonb) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_list_payment_statement_imports(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_list_payment_statement_lines(uuid,uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_get_payment_statement_match_candidates(uuid,uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_match_payment_statement_line(uuid,uuid,text,uuid,numeric,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_unmatch_payment_statement_line(uuid,uuid,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_complete_payment_statement_import(uuid,uuid,text) TO authenticated,service_role;
