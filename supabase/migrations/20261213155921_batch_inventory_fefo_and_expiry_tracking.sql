ALTER TABLE public.purchases
  ADD COLUMN IF NOT EXISTS batch_id uuid,
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS expiry_date date;

CREATE TABLE IF NOT EXISTS public.product_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  purchase_id uuid REFERENCES public.purchases(id) ON DELETE RESTRICT,
  batch_number text NOT NULL CHECK (length(trim(batch_number)) BETWEEN 1 AND 120),
  expiry_date date,
  quantity_received integer NOT NULL CHECK (quantity_received > 0),
  quantity_remaining integer NOT NULL CHECK (quantity_remaining >= 0 AND quantity_remaining <= quantity_received),
  unit_cost numeric NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  source_type text NOT NULL,
  source_id uuid NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS product_batches_source_unique
  ON public.product_batches(merchant_id,product_id,source_type,source_id);
CREATE UNIQUE INDEX IF NOT EXISTS product_batches_purchase_unique
  ON public.product_batches(merchant_id,purchase_id) WHERE purchase_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS product_batches_fefo_idx
  ON public.product_batches(merchant_id,product_id,expiry_date,received_at,id)
  WHERE quantity_remaining > 0;

CREATE TABLE IF NOT EXISTS public.inventory_batch_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  batch_id uuid NOT NULL REFERENCES public.product_batches(id) ON DELETE RESTRICT,
  inventory_movement_id uuid NOT NULL REFERENCES public.inventory_movements(id) ON DELETE RESTRICT,
  source_type text NOT NULL,
  source_id uuid NOT NULL,
  quantity_delta integer NOT NULL CHECK (quantity_delta <> 0),
  quantity_before integer NOT NULL CHECK (quantity_before >= 0),
  quantity_after integer NOT NULL CHECK (quantity_after >= 0),
  unit_cost numeric NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (quantity_after=quantity_before+quantity_delta)
);

CREATE UNIQUE INDEX IF NOT EXISTS inventory_batch_movements_inventory_batch_unique
  ON public.inventory_batch_movements(inventory_movement_id,batch_id);
CREATE INDEX IF NOT EXISTS inventory_batch_movements_source_idx
  ON public.inventory_batch_movements(merchant_id,product_id,source_type,source_id,created_at);

ALTER TABLE public.product_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_batch_movements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.product_batches FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON TABLE public.inventory_batch_movements FROM PUBLIC,anon,authenticated,service_role;

-- Existing aggregate stock is represented as one clearly labelled legacy
-- batch. No quantities, costs, expiry dates or accounting entries change.
INSERT INTO public.product_batches(
  merchant_id,product_id,batch_number,expiry_date,
  quantity_received,quantity_remaining,unit_cost,
  source_type,source_id,received_at,created_by
)
SELECT p.merchant_id,p.id,'LEGACY-'||left(p.id::text,8),p.expiry_date,
       p.stock,p.stock,p.cost,'legacy_opening',p.id,p.created_at,p.created_by
FROM public.products p
WHERE p.stock>0
ON CONFLICT (merchant_id,product_id,source_type,source_id) DO NOTHING;

CREATE OR REPLACE FUNCTION private.assert_aibos_product_batch_quantity(
  p_merchant_id uuid,p_product_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_stock integer;
  v_batch_stock integer;
  v_exists boolean;
BEGIN
  SELECT p.stock INTO v_stock
  FROM public.products p
  WHERE p.merchant_id=p_merchant_id AND p.id=p_product_id;
  v_exists:=FOUND;

  SELECT coalesce(sum(b.quantity_remaining),0)::integer INTO v_batch_stock
  FROM public.product_batches b
  WHERE b.merchant_id=p_merchant_id AND b.product_id=p_product_id;

  IF v_exists AND coalesce(v_stock,0)<>v_batch_stock THEN
    RAISE EXCEPTION 'AIBOS batch integrity: product stock (%) does not equal remaining batch quantity (%) for product %',
      v_stock,v_batch_stock,p_product_id;
  END IF;
  IF NOT v_exists AND v_batch_stock<>0 THEN
    RAISE EXCEPTION 'AIBOS batch integrity: batches exist without product %',p_product_id;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION private.aibos_product_batch_integrity_constraint_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_TABLE_NAME='product_batches' THEN
    IF TG_OP='DELETE' THEN
      PERFORM private.assert_aibos_product_batch_quantity(OLD.merchant_id,OLD.product_id);
    ELSIF TG_OP='UPDATE' THEN
      PERFORM private.assert_aibos_product_batch_quantity(OLD.merchant_id,OLD.product_id);
      PERFORM private.assert_aibos_product_batch_quantity(NEW.merchant_id,NEW.product_id);
    ELSE
      PERFORM private.assert_aibos_product_batch_quantity(NEW.merchant_id,NEW.product_id);
    END IF;
  ELSE
    IF TG_OP='DELETE' THEN
      PERFORM private.assert_aibos_product_batch_quantity(OLD.merchant_id,OLD.id);
    ELSE
      PERFORM private.assert_aibos_product_batch_quantity(NEW.merchant_id,NEW.id);
    END IF;
  END IF;
  RETURN NULL;
END;
$function$;

CREATE CONSTRAINT TRIGGER aibos_product_batch_quantity_deferred
  AFTER INSERT OR UPDATE OR DELETE ON public.product_batches
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION private.aibos_product_batch_integrity_constraint_trigger();

CREATE CONSTRAINT TRIGGER aibos_products_batch_quantity_deferred
  AFTER INSERT OR UPDATE ON public.products
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION private.aibos_product_batch_integrity_constraint_trigger();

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
BEGIN
  IF p_quantity IS NULL OR p_quantity<1 THEN
    RAISE EXCEPTION 'A positive batch quantity is required';
  END IF;

  IF p_purchase_id IS NOT NULL THEN
    SELECT * INTO v_batch
    FROM public.product_batches b
    WHERE b.merchant_id=p_merchant_id
      AND b.product_id=p_product_id
      AND b.purchase_id=p_purchase_id
    FOR UPDATE;
    v_specific_found:=FOUND;
    IF v_specific_found THEN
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

CREATE OR REPLACE FUNCTION private.apply_inventory_batch_movement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_purchase public.purchases%rowtype;
  v_batch_id uuid;
  v_batch_number text;
  v_expiry_date date;
  v_product_expiry date;
  v_transaction_id uuid;
  v_original record;
  v_after integer;
  v_before integer;
  v_restored integer:=0;
  v_batch public.product_batches%rowtype;
BEGIN
  IF EXISTS(
    SELECT 1 FROM public.inventory_batch_movements bm
    WHERE bm.inventory_movement_id=NEW.id
  ) THEN
    RETURN NEW;
  END IF;

  IF NEW.source_id IS NULL THEN
    RAISE EXCEPTION 'AIBOS batch integrity: inventory movement must have a stable source reference';
  END IF;

  IF NEW.movement_type='purchase_receipt' THEN
    SELECT * INTO v_purchase
    FROM public.purchases p
    WHERE p.id=NEW.source_id AND p.merchant_id=NEW.merchant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'AIBOS batch integrity: purchase receipt % has no purchase record',NEW.source_id;
    END IF;
    v_batch_id:=coalesce(v_purchase.batch_id,v_purchase.id);
    v_batch_number:=coalesce(nullif(trim(v_purchase.batch_number),''),'PURCHASE-'||left(v_purchase.id::text,8));
    v_expiry_date:=v_purchase.expiry_date;
    INSERT INTO public.product_batches(
      id,merchant_id,product_id,purchase_id,batch_number,expiry_date,
      quantity_received,quantity_remaining,unit_cost,source_type,source_id,
      received_at,created_by
    ) VALUES (
      v_batch_id,NEW.merchant_id,NEW.product_id,v_purchase.id,v_batch_number,v_expiry_date,
      NEW.quantity_delta,NEW.quantity_delta,NEW.unit_cost,'purchase_receipt',NEW.source_id,
      coalesce(v_purchase.purchased_at,NEW.created_at,now()),auth.uid()
    );
    INSERT INTO public.inventory_batch_movements(
      merchant_id,product_id,batch_id,inventory_movement_id,source_type,source_id,
      quantity_delta,quantity_before,quantity_after,unit_cost,actor_user_id
    ) VALUES (
      NEW.merchant_id,NEW.product_id,v_batch_id,NEW.id,'purchase_receipt',NEW.source_id,
      NEW.quantity_delta,0,NEW.quantity_delta,NEW.unit_cost,auth.uid()
    );

  ELSIF NEW.movement_type IN ('opening_balance','customer_return')
     OR (NEW.movement_type='adjustment' AND NEW.quantity_delta>0) THEN
    IF NEW.quantity_delta<1 THEN
      RAISE EXCEPTION 'AIBOS batch integrity: positive batch movements must add at least one unit';
    END IF;
    SELECT p.expiry_date INTO v_product_expiry
    FROM public.products p
    WHERE p.id=NEW.product_id AND p.merchant_id=NEW.merchant_id;

    IF NEW.movement_type='opening_balance' THEN
      v_batch_number:='OPENING-'||left(NEW.product_id::text,8);
      v_expiry_date:=v_product_expiry;
    ELSIF NEW.movement_type='customer_return' THEN
      v_batch_number:='RETURN-'||left(NEW.source_id::text,8);
      v_expiry_date:=NULL;
    ELSE
      v_batch_number:='ADJUST-'||left(NEW.source_id::text,8);
      SELECT CASE WHEN NOT EXISTS(
        SELECT 1 FROM public.product_batches b
        WHERE b.merchant_id=NEW.merchant_id AND b.product_id=NEW.product_id
          AND b.quantity_remaining>0
      ) THEN v_product_expiry ELSE NULL END INTO v_expiry_date;
    END IF;

    v_batch_id:=NEW.source_id;
    INSERT INTO public.product_batches(
      id,merchant_id,product_id,batch_number,expiry_date,
      quantity_received,quantity_remaining,unit_cost,source_type,source_id,
      received_at,created_by
    ) VALUES (
      v_batch_id,NEW.merchant_id,NEW.product_id,v_batch_number,v_expiry_date,
      NEW.quantity_delta,NEW.quantity_delta,NEW.unit_cost,NEW.movement_type,NEW.source_id,
      NEW.created_at,auth.uid()
    );
    INSERT INTO public.inventory_batch_movements(
      merchant_id,product_id,batch_id,inventory_movement_id,source_type,source_id,
      quantity_delta,quantity_before,quantity_after,unit_cost,actor_user_id
    ) VALUES (
      NEW.merchant_id,NEW.product_id,v_batch_id,NEW.id,NEW.movement_type,NEW.source_id,
      NEW.quantity_delta,0,NEW.quantity_delta,NEW.unit_cost,auth.uid()
    );

  ELSIF NEW.movement_type='sale' THEN
    IF NEW.quantity_delta>=0 THEN
      RAISE EXCEPTION 'AIBOS batch integrity: sale movements must reduce stock';
    END IF;
    PERFORM private.consume_product_batches(
      NEW.id,NEW.merchant_id,NEW.product_id,-NEW.quantity_delta,
      'sale',NEW.source_id,false,NULL
    );

  ELSIF NEW.movement_type IN ('writeoff','adjustment') AND NEW.quantity_delta<0 THEN
    PERFORM private.consume_product_batches(
      NEW.id,NEW.merchant_id,NEW.product_id,-NEW.quantity_delta,
      NEW.movement_type,NEW.source_id,true,NULL
    );

  ELSIF NEW.movement_type='supplier_return' THEN
    IF NEW.quantity_delta>=0 THEN
      RAISE EXCEPTION 'AIBOS batch integrity: supplier returns must reduce stock';
    END IF;
    PERFORM private.consume_product_batches(
      NEW.id,NEW.merchant_id,NEW.product_id,-NEW.quantity_delta,
      'supplier_return',NEW.source_id,true,NEW.source_id
    );

  ELSIF NEW.movement_type='sale_void' THEN
    IF NEW.quantity_delta<=0 THEN
      RAISE EXCEPTION 'AIBOS batch integrity: sale void movements must restore stock';
    END IF;
    SELECT coalesce(s.transaction_id,s.id) INTO v_transaction_id
    FROM public.sales s
    WHERE s.id=NEW.source_id AND s.merchant_id=NEW.merchant_id
    LIMIT 1;
    v_transaction_id:=coalesce(v_transaction_id,NEW.source_id);

    FOR v_original IN
      SELECT bm.* FROM public.inventory_batch_movements bm
      WHERE bm.merchant_id=NEW.merchant_id
        AND bm.product_id=NEW.product_id
        AND bm.source_type='sale'
        AND bm.source_id=v_transaction_id
        AND bm.quantity_delta<0
      ORDER BY bm.created_at,bm.id
    LOOP
      UPDATE public.product_batches b
      SET quantity_remaining=b.quantity_remaining+abs(v_original.quantity_delta)
      WHERE b.id=v_original.batch_id
        AND b.quantity_remaining+abs(v_original.quantity_delta)<=b.quantity_received
      RETURNING b.quantity_remaining INTO v_after;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'AIBOS batch integrity: original sale batch cannot be restored safely';
      END IF;
      v_before:=v_after-abs(v_original.quantity_delta);
      INSERT INTO public.inventory_batch_movements(
        merchant_id,product_id,batch_id,inventory_movement_id,source_type,source_id,
        quantity_delta,quantity_before,quantity_after,unit_cost,actor_user_id
      ) VALUES (
        NEW.merchant_id,NEW.product_id,v_original.batch_id,NEW.id,'sale_void',NEW.source_id,
        abs(v_original.quantity_delta),v_before,v_after,v_original.unit_cost,auth.uid()
      );
      v_restored:=v_restored+abs(v_original.quantity_delta);
    END LOOP;

    IF v_restored=0 THEN
      SELECT p.expiry_date INTO v_product_expiry
      FROM public.products p
      WHERE p.id=NEW.product_id AND p.merchant_id=NEW.merchant_id;
      v_batch_id:=NEW.source_id;
      INSERT INTO public.product_batches(
        id,merchant_id,product_id,batch_number,expiry_date,
        quantity_received,quantity_remaining,unit_cost,source_type,source_id,
        received_at,created_by
      ) VALUES (
        v_batch_id,NEW.merchant_id,NEW.product_id,
        'VOID-LEGACY-'||left(NEW.source_id::text,8),v_product_expiry,
        NEW.quantity_delta,NEW.quantity_delta,NEW.unit_cost,'sale_void_legacy',NEW.source_id,
        NEW.created_at,auth.uid()
      );
      INSERT INTO public.inventory_batch_movements(
        merchant_id,product_id,batch_id,inventory_movement_id,source_type,source_id,
        quantity_delta,quantity_before,quantity_after,unit_cost,actor_user_id
      ) VALUES (
        NEW.merchant_id,NEW.product_id,v_batch_id,NEW.id,'sale_void',NEW.source_id,
        NEW.quantity_delta,0,NEW.quantity_delta,NEW.unit_cost,auth.uid()
      );
    ELSIF v_restored<>NEW.quantity_delta THEN
      RAISE EXCEPTION 'AIBOS batch integrity: sale void quantity does not match original batch allocations';
    END IF;
  ELSE
    RAISE EXCEPTION 'AIBOS batch integrity: unsupported inventory movement type %',NEW.movement_type;
  END IF;

  UPDATE public.products p
  SET expiry_date=(
    SELECT min(b.expiry_date)
    FROM public.product_batches b
    WHERE b.merchant_id=NEW.merchant_id
      AND b.product_id=NEW.product_id
      AND b.quantity_remaining>0
      AND b.expiry_date IS NOT NULL
  )
  WHERE p.id=NEW.product_id AND p.merchant_id=NEW.merchant_id;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS aibos_apply_inventory_batch_movement ON public.inventory_movements;
CREATE TRIGGER aibos_apply_inventory_batch_movement
  AFTER INSERT ON public.inventory_movements
  FOR EACH ROW EXECUTE FUNCTION private.apply_inventory_batch_movement();

CREATE OR REPLACE FUNCTION public.shericeri_sync_purchase_stock(
  p_purchase jsonb,
  p_product_id uuid,
  p_expected_server_stock integer,
  p_expected_server_cost numeric,
  p_local_stock integer,
  p_local_cost numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_merchant_id uuid;
  v_purchase_id uuid;
  v_qty integer;
  v_unit_cost numeric;
  v_total numeric;
  v_current_stock integer;
  v_current_cost numeric;
  v_stock_applied boolean;
  v_expected_cost numeric;
  v_status text;
  v_supplier_id uuid;
  v_product_inactive boolean;
  v_existing_status text;
  v_existing_supplier_id uuid;
  v_existing_product_id uuid;
  v_existing_qty numeric;
  v_existing_unit_cost numeric;
  v_existing_total numeric;
  v_existing_batch_id uuid;
  v_existing_batch_number text;
  v_existing_expiry_date date;
  v_batch_id uuid;
  v_batch_number text;
  v_expiry_date date;
  v_purchase_exists boolean:=false;
BEGIN
  v_merchant_id:=nullif(p_purchase->>'merchant_id','')::uuid;
  v_purchase_id:=nullif(p_purchase->>'id','')::uuid;
  v_qty:=nullif(p_purchase->>'qty','')::integer;
  v_unit_cost:=nullif(p_purchase->>'unit_cost','')::numeric;
  v_total:=nullif(p_purchase->>'total','')::numeric;
  v_status:=coalesce(p_purchase->>'status','received');
  v_supplier_id:=nullif(p_purchase->>'supplier_id','')::uuid;
  v_batch_id:=coalesce(nullif(p_purchase->>'batch_id','')::uuid,nullif(p_purchase->>'id','')::uuid);
  v_batch_number:=coalesce(nullif(trim(p_purchase->>'batch_number'),''),'PURCHASE-'||left(coalesce(v_purchase_id::text,'unknown'),8));
  v_expiry_date:=nullif(p_purchase->>'expiry_date','')::date;

  IF v_merchant_id IS NULL OR v_purchase_id IS NULL OR v_qty IS NULL OR v_qty<1
     OR v_unit_cost IS NULL OR v_unit_cost<0 OR v_total IS NULL OR v_total<0
     OR abs(v_total-(v_qty*v_unit_cost))>0.005 OR v_batch_id IS NULL THEN
    RAISE EXCEPTION 'Purchase identity, quantity, unit cost, total or batch identity is invalid';
  END IF;
  IF NOT private.user_can_access_merchant(v_merchant_id,'manage_inventory') THEN
    RAISE EXCEPTION 'Not authorized to record inventory purchases';
  END IF;
  IF nullif(p_purchase->>'product_id','')::uuid IS DISTINCT FROM p_product_id THEN
    RAISE EXCEPTION 'Purchase product does not match the stock operation';
  END IF;
  IF v_supplier_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.suppliers WHERE id=v_supplier_id AND merchant_id=v_merchant_id
  ) THEN
    RAISE EXCEPTION 'Supplier does not belong to this business';
  END IF;
  IF v_status NOT IN ('ordered','received') THEN
    RAISE EXCEPTION 'Purchase status is invalid';
  END IF;

  SELECT coalesce(stock,0),coalesce(cost,0),coalesce(deleted,false)
    INTO v_current_stock,v_current_cost,v_product_inactive
  FROM public.products
  WHERE id=p_product_id AND merchant_id=v_merchant_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product was not found for this business'; END IF;

  SELECT status,stock_applied,supplier_id,product_id,qty,unit_cost,total,batch_id,batch_number,expiry_date
    INTO v_existing_status,v_stock_applied,v_existing_supplier_id,v_existing_product_id,
         v_existing_qty,v_existing_unit_cost,v_existing_total,v_existing_batch_id,
         v_existing_batch_number,v_existing_expiry_date
  FROM public.purchases
  WHERE id=v_purchase_id AND merchant_id=v_merchant_id
  FOR UPDATE;
  v_purchase_exists:=FOUND;

  IF v_purchase_exists THEN
    IF v_existing_supplier_id IS DISTINCT FROM v_supplier_id
       OR v_existing_product_id IS DISTINCT FROM p_product_id
       OR v_existing_qty IS DISTINCT FROM v_qty
       OR v_existing_unit_cost IS DISTINCT FROM v_unit_cost
       OR abs(coalesce(v_existing_total,0)-v_total)>0.005
       OR (v_existing_batch_id IS NOT NULL AND v_existing_batch_id IS DISTINCT FROM v_batch_id)
       OR (v_existing_batch_number IS NOT NULL AND v_existing_batch_number IS DISTINCT FROM v_batch_number)
       OR (v_existing_expiry_date IS NOT NULL AND v_existing_expiry_date IS DISTINCT FROM v_expiry_date) THEN
      RAISE EXCEPTION 'A purchase retry cannot change its supplier, product, quantity, unit cost or batch metadata';
    END IF;

    IF v_existing_status='received' THEN
      IF NOT coalesce(v_stock_applied,false) OR NOT EXISTS(
        SELECT 1 FROM public.inventory_movements im
        WHERE im.merchant_id=v_merchant_id AND im.product_id=p_product_id
          AND im.source_id=v_purchase_id AND im.movement_type='purchase_receipt'
      ) THEN
        RETURN jsonb_build_object('ok',false,'already_recorded',true,'stock_conflict',true,
          'conflict_reason','existing_purchase_missing_receipt','server_stock',v_current_stock,'server_cost',v_current_cost);
      END IF;
      IF v_existing_batch_id IS NOT NULL AND NOT EXISTS(
        SELECT 1 FROM public.product_batches b
        WHERE b.id=v_existing_batch_id AND b.merchant_id=v_merchant_id
          AND b.product_id=p_product_id AND b.purchase_id=v_purchase_id
      ) THEN
        RETURN jsonb_build_object('ok',false,'already_recorded',true,'stock_conflict',true,
          'conflict_reason','existing_purchase_missing_batch','server_stock',v_current_stock,'server_cost',v_current_cost);
      END IF;
      RETURN jsonb_build_object('ok',true,'already_recorded',true,'stock_conflict',false,
        'server_stock',v_current_stock,'server_cost',v_current_cost);
    ELSIF v_existing_status='ordered' AND v_status='ordered' THEN
      RETURN jsonb_build_object('ok',true,'already_recorded',true,'stock_conflict',false,'ordered',true);
    ELSIF v_existing_status<>'ordered' OR v_status<>'received' THEN
      RAISE EXCEPTION 'Only an ordered purchase can transition to received';
    END IF;
  END IF;

  IF v_product_inactive THEN
    RAISE EXCEPTION 'An inactive product cannot receive a purchase. Reactivate it before recording a purchase.';
  END IF;

  IF v_status='ordered' THEN
    IF v_purchase_exists THEN RAISE EXCEPTION 'The existing purchase is already recorded'; END IF;
    INSERT INTO public.purchases
    SELECT (jsonb_populate_record(
      NULL::public.purchases,
      p_purchase||jsonb_build_object(
        'stock_applied',false,'batch_id',v_batch_id,
        'batch_number',v_batch_number,'expiry_date',v_expiry_date
      )
    )).*;
    RETURN jsonb_build_object('ok',true,'stock_conflict',false,'ordered',true);
  END IF;

  IF p_expected_server_stock IS NULL OR p_expected_server_cost IS NULL
     OR p_local_stock IS NULL OR p_local_cost IS NULL
     OR p_local_stock<>p_expected_server_stock+v_qty THEN
    RAISE EXCEPTION 'Purchase stock values are invalid';
  END IF;

  IF v_current_stock+v_qty>0 THEN
    v_expected_cost:=round(((v_current_stock*v_current_cost)+(v_qty*v_unit_cost))::numeric/(v_current_stock+v_qty),4);
  ELSE
    v_expected_cost:=v_unit_cost;
  END IF;

  IF v_current_stock<>p_expected_server_stock OR v_current_cost<>p_expected_server_cost THEN
    RETURN jsonb_build_object('ok',false,'stock_conflict',true,'server_stock',v_current_stock,'server_cost',v_current_cost);
  END IF;
  IF p_local_cost<>v_expected_cost THEN
    RAISE EXCEPTION 'Weighted average purchase cost does not match the server calculation';
  END IF;

  IF v_purchase_exists THEN
    UPDATE public.purchases
    SET status='received',stock_applied=true,
        purchased_at=coalesce(nullif(p_purchase->>'purchased_at','')::timestamptz,now()),
        batch_id=coalesce(batch_id,v_batch_id),
        batch_number=coalesce(batch_number,v_batch_number),
        expiry_date=coalesce(expiry_date,v_expiry_date),
        updated_at=now()
    WHERE id=v_purchase_id AND merchant_id=v_merchant_id;
  ELSE
    INSERT INTO public.purchases
    SELECT (jsonb_populate_record(
      NULL::public.purchases,
      p_purchase||jsonb_build_object(
        'stock_applied',true,'batch_id',v_batch_id,
        'batch_number',v_batch_number,'expiry_date',v_expiry_date
      )
    )).*;
  END IF;

  PERFORM set_config('aibos.stock_movement_type','purchase_receipt',true);
  PERFORM set_config('aibos.stock_movement_source_id',v_purchase_id::text,true);
  PERFORM set_config('aibos.stock_movement_reason','Purchase received',true);
  PERFORM set_config('aibos.stock_movement_unit_cost',v_unit_cost::text,true);

  UPDATE public.products SET stock=p_local_stock,cost=p_local_cost
  WHERE id=p_product_id AND merchant_id=v_merchant_id;

  IF NOT EXISTS(
    SELECT 1 FROM public.inventory_movements im
    WHERE im.merchant_id=v_merchant_id AND im.product_id=p_product_id
      AND im.source_id=v_purchase_id AND im.movement_type='purchase_receipt'
  ) THEN
    RAISE EXCEPTION 'Purchase stock update did not create its inventory receipt movement';
  END IF;

  IF NOT EXISTS(
    SELECT 1 FROM public.product_batches b
    WHERE b.merchant_id=v_merchant_id AND b.product_id=p_product_id
      AND b.purchase_id=v_purchase_id AND b.quantity_remaining=v_qty
  ) THEN
    RAISE EXCEPTION 'Purchase receipt did not create its traceable batch';
  END IF;

  RETURN jsonb_build_object(
    'ok',true,'stock_conflict',false,'server_stock',p_local_stock,
    'server_cost',p_local_cost,'received_from_order',v_purchase_exists,
    'batch_id',v_batch_id,'batch_number',v_batch_number,'expiry_date',v_expiry_date
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_list_product_batches(
  p_merchant_id uuid,p_product_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_cost_access boolean;
  v_result jsonb;
BEGIN
  IF NOT private.user_can_access_merchant(p_merchant_id,'view_inventory') THEN
    RAISE EXCEPTION 'Not authorized to view inventory batches';
  END IF;
  IF NOT EXISTS(
    SELECT 1 FROM public.products p
    WHERE p.id=p_product_id AND p.merchant_id=p_merchant_id
  ) THEN
    RAISE EXCEPTION 'Product was not found for this business';
  END IF;
  v_cost_access:=private.user_can_access_merchant(p_merchant_id,'view_inventory_costs')
    OR private.user_can_access_merchant(p_merchant_id,'manage_finance');
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',b.id,'merchant_id',b.merchant_id,'product_id',b.product_id,
    'purchase_id',b.purchase_id,'batch_number',b.batch_number,
    'expiry_date',b.expiry_date,'quantity_received',b.quantity_received,
    'quantity_remaining',b.quantity_remaining,
    'unit_cost',CASE WHEN v_cost_access THEN b.unit_cost ELSE NULL END,
    'source_type',b.source_type,'received_at',b.received_at
  ) ORDER BY b.expiry_date ASC NULLS LAST,b.received_at ASC,b.id ASC),'[]'::jsonb)
  INTO v_result
  FROM public.product_batches b
  WHERE b.merchant_id=p_merchant_id AND b.product_id=p_product_id;
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_list_merchant_product_batches(p_merchant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_cost_access boolean;
  v_result jsonb;
BEGIN
  IF NOT private.user_can_access_merchant(p_merchant_id,'view_inventory') THEN
    RAISE EXCEPTION 'Not authorized to view inventory batches';
  END IF;
  v_cost_access:=private.user_can_access_merchant(p_merchant_id,'view_inventory_costs')
    OR private.user_can_access_merchant(p_merchant_id,'manage_finance');
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',b.id,'merchant_id',b.merchant_id,'product_id',b.product_id,
    'purchase_id',b.purchase_id,'batch_number',b.batch_number,
    'expiry_date',b.expiry_date,'quantity_received',b.quantity_received,
    'quantity_remaining',b.quantity_remaining,
    'unit_cost',CASE WHEN v_cost_access THEN b.unit_cost ELSE NULL END,
    'source_type',b.source_type,'received_at',b.received_at
  ) ORDER BY b.expiry_date ASC NULLS LAST,b.received_at ASC,b.id ASC),'[]'::jsonb)
  INTO v_result
  FROM public.product_batches b
  WHERE b.merchant_id=p_merchant_id;
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.shericeri_update_product_batch(
  p_merchant_id uuid,p_batch_id uuid,p_batch_number text,p_expiry_date date,p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_batch public.product_batches%rowtype;
BEGIN
  IF NOT private.user_can_access_merchant(p_merchant_id,'manage_inventory') THEN
    RAISE EXCEPTION 'Not authorized to manage inventory batches';
  END IF;
  IF p_batch_id IS NULL OR coalesce(length(trim(p_batch_number)),0)<1
     OR length(trim(p_batch_number))>120 OR coalesce(length(trim(p_reason)),0)<3 THEN
    RAISE EXCEPTION 'A batch number and clear reason are required';
  END IF;
  SELECT * INTO v_batch
  FROM public.product_batches
  WHERE id=p_batch_id AND merchant_id=p_merchant_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Inventory batch was not found'; END IF;

  UPDATE public.product_batches
  SET batch_number=trim(p_batch_number),expiry_date=p_expiry_date
  WHERE id=p_batch_id AND merchant_id=p_merchant_id;

  UPDATE public.products p
  SET expiry_date=(
    SELECT min(b.expiry_date)
    FROM public.product_batches b
    WHERE b.merchant_id=p_merchant_id AND b.product_id=v_batch.product_id
      AND b.quantity_remaining>0 AND b.expiry_date IS NOT NULL
  )
  WHERE p.id=v_batch.product_id AND p.merchant_id=p_merchant_id;

  INSERT INTO public.audit_log(
    id,merchant_id,actor_user_id,action,entity_type,entity_id,reason,details,created_at
  ) VALUES (
    gen_random_uuid(),p_merchant_id,auth.uid(),'update','product_batch',p_batch_id,
    trim(p_reason),jsonb_build_object(
      'product_id',v_batch.product_id,
      'old_batch_number',v_batch.batch_number,'new_batch_number',trim(p_batch_number),
      'old_expiry_date',v_batch.expiry_date,'new_expiry_date',p_expiry_date
    ),now()
  );

  RETURN jsonb_build_object('ok',true,'batch_id',p_batch_id,
    'batch_number',trim(p_batch_number),'expiry_date',p_expiry_date);
END;
$function$;

REVOKE ALL ON FUNCTION private.assert_aibos_product_batch_quantity(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.aibos_product_batch_integrity_constraint_trigger() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.consume_product_batches(uuid,uuid,uuid,integer,text,uuid,boolean,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.apply_inventory_batch_movement() FROM PUBLIC,anon,authenticated,service_role;

REVOKE ALL ON FUNCTION public.shericeri_list_product_batches(uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_list_merchant_product_batches(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.shericeri_update_product_batch(uuid,uuid,text,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.shericeri_list_product_batches(uuid,uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_list_merchant_product_batches(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_update_product_batch(uuid,uuid,text,date,text) TO authenticated,service_role;

COMMENT ON TABLE public.product_batches IS
  'Traceable per-product inventory batches. Remaining quantities must reconcile exactly to aggregate product stock.';
COMMENT ON TABLE public.inventory_batch_movements IS
  'Append-only batch-level quantity movements linked to the canonical inventory movement ledger.';
