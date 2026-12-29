#!/usr/bin/env bash
set -euo pipefail

: "\${SIM_DB_URL:?SIM_DB_URL is required}"
tmp="\${RUNNER_TEMP:-/tmp}/aibos-two-device-sale-cart"
mkdir -p "$tmp"

cat > "$tmp/device-one.sql" <<'SQL'
BEGIN;
SET ROLE authenticated;
SET request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';
SET request.jwt.claims = '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}';
SELECT public.shericeri_sync_sale_cart(
  '[{"id":"50000000-0000-4000-8000-000000000002","merchant_id":"10000000-0000-4000-8000-000000000001","product_id":"40000000-0000-4000-8000-000000000002","product_name_snapshot":"Concurrency Race Item","qty":1,"price":15,"cost":10,"created_at":"2026-12-13T00:00:00Z","transaction_id":"60000000-0000-4000-8000-000000000002","invoice_number":"TEST-RACE-DEVICE-ONE","payment_method":"cash","created_by":"20000000-0000-4000-8000-000000000001","created_by_name":"Simulation Owner"}]'::jsonb,
  '[{"product_id":"40000000-0000-4000-8000-000000000002","expected_server_stock":1,"local_stock":0,"qty":1}]'::jsonb
);
DO $$ BEGIN PERFORM pg_sleep(2); END $$;
COMMIT;
SQL

cat > "$tmp/device-two.sql" <<'SQL'
BEGIN;
SET ROLE authenticated;
SET request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';
SET request.jwt.claims = '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000002"}';
SELECT public.shericeri_sync_sale_cart(
  '[{"id":"50000000-0000-4000-8000-000000000003","merchant_id":"10000000-0000-4000-8000-000000000001","product_id":"40000000-0000-4000-8000-000000000002","product_name_snapshot":"Concurrency Race Item","qty":1,"price":15,"cost":10,"created_at":"2026-12-13T00:00:00Z","transaction_id":"60000000-0000-4000-8000-000000000003","invoice_number":"TEST-RACE-DEVICE-TWO","payment_method":"cash","created_by":"20000000-0000-4000-8000-000000000001","created_by_name":"Simulation Owner"}]'::jsonb,
  '[{"product_id":"40000000-0000-4000-8000-000000000002","expected_server_stock":1,"local_stock":0,"qty":1}]'::jsonb
);
COMMIT;
SQL

psql "$SIM_DB_URL" --no-psqlrc --set ON_ERROR_STOP=1 --quiet --tuples-only --no-align \
  --file="$tmp/device-one.sql" > "$tmp/device-one.out" &
pid_one=$!
sleep 0.25
psql "$SIM_DB_URL" --no-psqlrc --set ON_ERROR_STOP=1 --quiet --tuples-only --no-align \
  --file="$tmp/device-two.sql" > "$tmp/device-two.out" &
pid_two=$!
wait "$pid_one"
wait "$pid_two"

if ! grep -q '"ok": true' "$tmp/device-one.out" || ! grep -q '"stock_conflict": false' "$tmp/device-one.out"; then
  echo "::error::Device one did not commit the sale as expected."
  cat "$tmp/device-one.out"
  exit 1
fi
if ! grep -q '"ok": false' "$tmp/device-two.out" || ! grep -q '"stock_conflict": true' "$tmp/device-two.out"; then
  echo "::error::Device two did not receive a stock conflict."
  cat "$tmp/device-two.out"
  exit 1
fi

psql "$SIM_DB_URL" --no-psqlrc --set ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  v_stock integer;
  v_sales integer;
  v_sale_movements integer;
  v_revenue_entries integer;
  v_cogs_entries integer;
  v_journal_lines integer;
BEGIN
  SELECT stock INTO v_stock FROM public.products
  WHERE id='40000000-0000-4000-8000-000000000002';
  SELECT count(*) INTO v_sales FROM public.sales
  WHERE product_id='40000000-0000-4000-8000-000000000002'
    AND transaction_id IN (
      '60000000-0000-4000-8000-000000000002',
      '60000000-0000-4000-8000-000000000003'
    );
  SELECT count(*) INTO v_sale_movements FROM public.inventory_movements
  WHERE product_id='40000000-0000-4000-8000-000000000002'
    AND movement_type='sale'
    AND source_id IN (
      '60000000-0000-4000-8000-000000000002',
      '60000000-0000-4000-8000-000000000003'
    );
  SELECT count(*) INTO v_revenue_entries FROM public.journal_entries
  WHERE source_type='sale'
    AND source_id='50000000-0000-4000-8000-000000000002'
    AND merchant_id='10000000-0000-4000-8000-000000000001'
    AND voided=false;
  SELECT count(*) INTO v_cogs_entries FROM public.journal_entries
  WHERE source_type='sale_cogs'
    AND source_id='50000000-0000-4000-8000-000000000002'
    AND merchant_id='10000000-0000-4000-8000-000000000001'
    AND voided=false;
  SELECT count(*) INTO v_journal_lines FROM public.journal_lines jl
  JOIN public.journal_entries je ON je.id=jl.journal_entry_id
  WHERE je.source_id='50000000-0000-4000-8000-000000000002'
    AND je.source_type IN ('sale','sale_cogs')
    AND je.merchant_id='10000000-0000-4000-8000-000000000001';
  IF v_stock<>0 OR v_sales<>1 OR v_sale_movements<>1
     OR v_revenue_entries<>1 OR v_cogs_entries<>1 OR v_journal_lines<>4 THEN
    RAISE EXCEPTION 'Concurrent sale invariant failed: stock %, sales %, movements %, revenue journals %, COGS journals %, journal lines %',
      v_stock,v_sales,v_sale_movements,v_revenue_entries,v_cogs_entries,v_journal_lines;
  END IF;
  RAISE NOTICE 'PASS: two authenticated device sessions raced for the last unit; one sale, one stock movement, one revenue journal and one COGS journal committed; no oversell.';
END $$;
SQL

echo "Device one result:"
cat "$tmp/device-one.out"
echo "Device two result:"
cat "$tmp/device-two.out"
