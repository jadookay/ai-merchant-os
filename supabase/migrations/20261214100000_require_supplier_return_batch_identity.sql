-- Supplier returns must not silently consume unrelated batches when a
-- new purchase's original traceable batch is missing or inconsistent.

CREATE OR REPLACE FUNCTION private.consume_product_batches(
  p_inventory_movement_id uuid,
  p_merchant_id uuid,
  p_product_id uuid,
  p_quantity integer,
  p_movement_type text,
  p_source_id uuid,
  p_include_expired boolean DEFAULT true,
  p_purchase_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_batch public.product_batches%rowtype;
  v_remaining integer:=p_quantity;
  v_take integer;
  v_after integer;
  v_before integer;
  v_specific_found boolean:=false;
  v_purchase_batch_id uuid;
  v_purchase_product_id uuid;
  v_purchase_found boolean:=false;
BEGIN
  IF p_quantity IS NULL OR p_quantity<1 THEN
    RAISE EXCEPTION 'A positive batch quantity is required';
  END IF;

  IF p_purchase_id IS NOT NULL THEN
    SELECT p.batch_id,p.product_id INTO v_purchase_batch_id,v_purchase_product_id
    FROM public.purchases p
    WHERE p.id=p_purchase_id AND p.merchant_id=p_merchant_id
    FOR UPDATE;
    v_purchase_found:=FOUND;
    IF v_purchase_found AND v_purchase_product_id IS DISTINCT FROM p_product_id THEN
      RAISE EXCEPTION 'Supplier return purchase belongs to a different product';
    END IF;

    IF v_purchase_found THEN
      SELECT * INTO v_batch
      FROM public.product_batches b
      WHERE b.merchant_id=p_merchant_id
        AND b.product_id=p_product_id
        AND b.purchase_id=p_purchase_id
      FOR UPDATE;
      v_specific_found:=FOUND;
    END IF;
    IF v_specific_found THEN
      IF v_purchase_batch_id IS NOT NULL AND v_batch.id IS DISTINCT FROM v_purchase_batch_id THEN
        RAISE EXCEPTION 'The original purchase batch identity does not match its purchase record';
      END IF;
      IF v_batch.quantity_remaining<p_quantity THEN
        RAISE EXCEPTION 'The original purchase batch no longer contains enough units to return or void this purchase';
      END IF;
      v_take:=p_quantity;
      v_before:=v_batch.quantity_remaining;
      v_after:=v_before-v_take;
      UPDATE public.product_batches
      SET quantity_remaining=v_after
      WHERE id=v_batch.id;
      INSERT INTO public.inventory_batch_movements(
        merchant_id,product_id,batch_id,inventory_movement_id,
        source_type,source_id,quantity_delta,quantity_before,quantity_after,
        unit_cost,actor_user_id
      ) VALUES (
        p_merchant_id,p_product_id,v_batch.id,p_inventory_movement_id,
        p_movement_type,p_source_id,-v_take,v_before,v_after,
        v_batch.unit_cost,auth.uid()
      );
      RETURN;
    END IF;
    IF v_purchase_found AND v_purchase_batch_id IS NOT NULL THEN
      RAISE EXCEPTION 'The original purchase batch is missing; refusing to return stock from an unrelated batch';
    END IF;
    -- Legacy purchases without batch identity and generic supplier returns
    -- retain the historical FEFO fallback. Newly batched purchases must
    -- return from their own original batch.
  END IF;

  FOR v_batch IN
    SELECT b.*
    FROM public.product_batches b
    WHERE b.merchant_id=p_merchant_id
      AND b.product_id=p_product_id
      AND b.quantity_remaining>0
      AND (p_include_expired OR b.expiry_date IS NULL OR b.expiry_date>=current_date)
    ORDER BY b.expiry_date ASC NULLS LAST,b.received_at ASC,b.created_at ASC,b.id ASC
    FOR UPDATE
  LOOP
    EXIT WHEN v_remaining=0;
    v_take:=least(v_remaining,v_batch.quantity_remaining);
    v_before:=v_batch.quantity_remaining;
    v_after:=v_before-v_take;
    UPDATE public.product_batches
    SET quantity_remaining=v_after
    WHERE id=v_batch.id;
    INSERT INTO public.inventory_batch_movements(
      merchant_id,product_id,batch_id,inventory_movement_id,
      source_type,source_id,quantity_delta,quantity_before,quantity_after,
      unit_cost,actor_user_id
    ) VALUES (
      p_merchant_id,p_product_id,v_batch.id,p_inventory_movement_id,
      p_movement_type,p_source_id,-v_take,v_before,v_after,
      v_batch.unit_cost,auth.uid()
    );
    v_remaining:=v_remaining-v_take;
  END LOOP;

  IF v_remaining>0 THEN
    IF NOT p_include_expired THEN
      RAISE EXCEPTION 'Expired inventory cannot be sold or unexpired batch quantities are insufficient for this sale';
    END IF;
    RAISE EXCEPTION 'Insufficient remaining batch quantities for this inventory movement';
  END IF;
END;
$function$;
