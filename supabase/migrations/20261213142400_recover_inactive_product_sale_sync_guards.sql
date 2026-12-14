CREATE OR REPLACE FUNCTION public.shericeri_sync_sale_cart(p_sales jsonb, p_stock_checks jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_merchant_id uuid;
  v_transaction_id uuid;
  v_invoice_number text;
  v_line_count integer;
  v_existing_count integer;
  v_existing_id_count integer;
  v_check jsonb;
  v_product_id uuid;
  v_expected_stock integer;
  v_local_stock integer;
  v_qty integer;
  v_current_stock integer;
  v_product_inactive boolean;
  v_conflicts jsonb:='[]'::jsonb;
begin
  if p_sales is null or p_stock_checks is null
     or jsonb_typeof(p_sales) is distinct from 'array'
     or jsonb_array_length(p_sales)<1
     or jsonb_array_length(p_sales)>100
     or jsonb_typeof(p_stock_checks) is distinct from 'array'
     or jsonb_array_length(p_stock_checks)<1 then
    raise exception 'A sale invoice must contain valid sale lines and stock checks';
  end if;

  v_line_count:=jsonb_array_length(p_sales);
  v_merchant_id:=nullif(p_sales->0->>'merchant_id','')::uuid;
  v_transaction_id:=nullif(p_sales->0->>'transaction_id','')::uuid;
  v_invoice_number:=nullif(trim(p_sales->0->>'invoice_number'),'');
  if v_merchant_id is null or v_transaction_id is null or v_invoice_number is null then
    raise exception 'Sale invoice identity is incomplete';
  end if;
  if not private.user_can_access_merchant(v_merchant_id,'create_sale') then
    raise exception 'Not authorized to record sales';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_sales) as s(value)
    where nullif(s.value->>'id','') is null
       or nullif(s.value->>'product_id','') is null
       or nullif(s.value->>'merchant_id','')::uuid is distinct from v_merchant_id
       or nullif(s.value->>'transaction_id','')::uuid is distinct from v_transaction_id
       or nullif(trim(s.value->>'invoice_number'),'') is distinct from v_invoice_number
       or coalesce((s.value->>'qty')::integer,0)<1
       or coalesce((s.value->>'price')::numeric,-1)<0
       or coalesce((s.value->>'cost')::numeric,-1)<0
  ) then
    raise exception 'Sale invoice contains an invalid or mismatched line';
  end if;

  if (select count(distinct (s.value->>'id')::uuid) from jsonb_array_elements(p_sales) as s(value))<>v_line_count then
    raise exception 'Sale invoice contains duplicate line identifiers';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_sales) as s(value)
    where nullif(s.value->>'customer_id','') is not null
      and not exists(
        select 1 from public.customers c
        where c.id=(s.value->>'customer_id')::uuid and c.merchant_id=v_merchant_id
      )
  ) then
    raise exception 'A sale customer does not belong to this business';
  end if;

  -- A successful retry is idempotent. A partially existing invoice is never
  -- silently completed because its stock history may have been changed elsewhere.
  select count(*) into v_existing_count
  from public.sales
  where merchant_id=v_merchant_id and transaction_id=v_transaction_id;
  if v_existing_count>0 then
    select count(*) into v_existing_id_count
    from public.sales s
    where s.merchant_id=v_merchant_id and s.transaction_id=v_transaction_id
      and s.id in (select (x.value->>'id')::uuid from jsonb_array_elements(p_sales) as x(value));
    if v_existing_count=v_line_count and v_existing_id_count=v_line_count then
      return jsonb_build_object('ok',true,'already_recorded',true,'stock_conflict',false);
    end if;
    raise exception 'This invoice already has a partial server record; reconcile it before retrying';
  end if;

  if exists(
    select 1 from public.sales s
    where s.id in (select (x.value->>'id')::uuid from jsonb_array_elements(p_sales) as x(value))
  ) then
    raise exception 'A sale line identifier is already in use';
  end if;

  if jsonb_array_length(p_stock_checks)<>(
    select count(distinct (s.value->>'product_id')::uuid)
    from jsonb_array_elements(p_sales) as s(value)
  ) or (
    select count(distinct (c.value->>'product_id')::uuid)
    from jsonb_array_elements(p_stock_checks) as c(value)
  )<>jsonb_array_length(p_stock_checks) then
    raise exception 'Stock checks must contain exactly one entry for each invoice product';
  end if;

  -- Lock products in a deterministic order to avoid deadlocks when invoices
  -- contain overlapping products on different devices.
  for v_check in
    select c.value from jsonb_array_elements(p_stock_checks) as c(value)
    order by (c.value->>'product_id')::uuid
  loop
    v_product_id:=nullif(v_check->>'product_id','')::uuid;
    v_expected_stock:=nullif(v_check->>'expected_server_stock','')::integer;
    v_local_stock:=nullif(v_check->>'local_stock','')::integer;
    v_qty:=nullif(v_check->>'qty','')::integer;

    if v_product_id is null or v_expected_stock is null or v_local_stock is null
       or v_qty is null or v_qty<1 or v_local_stock<0
       or v_local_stock<>v_expected_stock-v_qty then
      raise exception 'A product stock check is invalid';
    end if;
    if not exists(
      select 1 from jsonb_array_elements(p_sales) as s(value)
      where (s.value->>'product_id')::uuid=v_product_id
    ) then
      raise exception 'A stock check references a product outside this invoice';
    end if;
    if v_qty<>(
      select coalesce(sum((s.value->>'qty')::integer),0)
      from jsonb_array_elements(p_sales) as s(value)
      where (s.value->>'product_id')::uuid=v_product_id
    ) then
      raise exception 'A stock check quantity does not match the invoice lines';
    end if;

    select coalesce(p.stock,0), coalesce(p.deleted,false) into v_current_stock, v_product_inactive
    from public.products p
    where p.id=v_product_id and p.merchant_id=v_merchant_id
    for update;
    if not found then
      raise exception 'An invoice product was not found for this business';
    end if;
    if v_product_inactive then
      raise exception 'An inactive product cannot be sold. Reactivate it before recording a sale.';
    end if;

    if v_current_stock<>v_expected_stock then
      v_conflicts:=v_conflicts||jsonb_build_array(jsonb_build_object(
        'product_id',v_product_id,'server_stock',v_current_stock,
        'expected_server_stock',v_expected_stock,'local_stock',v_local_stock,'qty',v_qty
      ));
    end if;
  end loop;

  if jsonb_array_length(v_conflicts)>0 then
    return jsonb_build_object('ok',false,'stock_conflict',true,'conflicts',v_conflicts);
  end if;

  for v_check in select value from jsonb_array_elements(p_stock_checks) as c(value)
  loop
    perform set_config('aibos.stock_movement_type','sale',true);
    perform set_config('aibos.stock_movement_source_id',v_transaction_id::text,true);
    perform set_config('aibos.stock_movement_reason','Sale invoice posted',true);
    perform set_config('aibos.stock_movement_unit_cost',coalesce((select max((x.value->>'cost')::numeric) from jsonb_array_elements(p_sales) as x(value) where (x.value->>'product_id')::uuid=(v_check->>'product_id')::uuid),0)::text,true);
    update public.products
    set stock=(v_check->>'local_stock')::integer
    where id=(v_check->>'product_id')::uuid and merchant_id=v_merchant_id;
  end loop;

  insert into public.sales
  select (jsonb_populate_record(
    null::public.sales,
    s.value||jsonb_build_object('stock_applied',true,'voided',false)
  )).*
  from jsonb_array_elements(p_sales) as s(value);

  return jsonb_build_object(
    'ok',true,'stock_conflict',false,'already_recorded',false,
    'transaction_id',v_transaction_id,'invoice_number',v_invoice_number,
    'line_count',v_line_count
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_sync_sale_stock(p_sale jsonb, p_product_id uuid, p_local_stock integer, p_expected_server_stock integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_merchant_id uuid;
  v_sale_id uuid;
  v_qty integer;
  v_price numeric;
  v_cost numeric;
  v_customer_id uuid;
  v_current_stock integer;
  v_product_inactive boolean;
  v_stock_applied boolean;
begin
  v_merchant_id:=nullif(p_sale->>'merchant_id','')::uuid;
  v_sale_id:=nullif(p_sale->>'id','')::uuid;
  v_qty:=nullif(p_sale->>'qty','')::integer;
  v_price:=nullif(p_sale->>'price','')::numeric;
  v_cost:=nullif(p_sale->>'cost','')::numeric;
  v_customer_id:=nullif(p_sale->>'customer_id','')::uuid;
  if v_merchant_id is null or v_sale_id is null or v_qty is null or v_qty<1 or v_price is null or v_price<0 or v_cost is null or v_cost<0 then raise exception 'Sale identity, quantity, price or cost is invalid'; end if;
  if not private.user_can_access_merchant(v_merchant_id,'create_sale') then raise exception 'Not authorized to record sales'; end if;
  if nullif(p_sale->>'product_id','')::uuid is distinct from p_product_id then raise exception 'Sale product does not match the stock operation'; end if;
  if v_customer_id is not null and not exists(select 1 from public.customers where id=v_customer_id and merchant_id=v_merchant_id) then raise exception 'Customer does not belong to this business'; end if;
  if p_product_id is null or p_local_stock is null or p_expected_server_stock is null or p_local_stock<0 or p_local_stock<>p_expected_server_stock-v_qty then
    raise exception 'Sale stock values are invalid';
  end if;
  select coalesce(stock,0), coalesce(deleted,false) into v_current_stock, v_product_inactive from public.products where id=p_product_id and merchant_id=v_merchant_id for update;
  if not found then raise exception 'Product was not found for this business'; end if;

  select stock_applied into v_stock_applied from public.sales where id=v_sale_id and merchant_id=v_merchant_id;
  if found then
    return jsonb_build_object('ok',true,'already_recorded',true,'stock_conflict',not coalesce(v_stock_applied,false),'server_stock',v_current_stock);
  end if;
  if v_product_inactive then raise exception 'An inactive product cannot be sold. Reactivate it before recording a sale.'; end if;
  -- Do not insert a sale unless the stock precondition is true. A conflict therefore
  -- leaves no half-recorded transaction; the client can refresh stock and retry safely.
  if v_current_stock<>p_expected_server_stock then
    return jsonb_build_object('ok',false,'stock_conflict',true,'server_stock',v_current_stock,'local_stock',p_local_stock);
  end if;
  insert into public.sales
  select (jsonb_populate_record(null::public.sales,p_sale || jsonb_build_object('stock_applied',true,'voided',false))).*;
  perform set_config('aibos.stock_movement_type','sale',true);
  perform set_config('aibos.stock_movement_source_id',v_sale_id::text,true);
  perform set_config('aibos.stock_movement_reason','Sale invoice posted',true);
  perform set_config('aibos.stock_movement_unit_cost',v_cost::text,true);
  update public.products set stock=p_local_stock where id=p_product_id and merchant_id=v_merchant_id;
  return jsonb_build_object('ok',true,'stock_conflict',false,'server_stock',p_local_stock);
end;
$function$;

REVOKE ALL ON FUNCTION public.shericeri_sync_sale_cart(jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shericeri_sync_sale_cart(jsonb,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.shericeri_sync_sale_stock(jsonb,uuid,integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shericeri_sync_sale_stock(jsonb,uuid,integer,integer) TO authenticated;
