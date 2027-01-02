-- Disposable PostgreSQL integration test for Shericeri's read-only merchant context RPC.
-- Run only against a schema-only CI database. All synthetic rows are rolled back.
BEGIN;

DO $$
BEGIN
  IF has_function_privilege('anon','public.shericeri_read_business_context(uuid,integer)','EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous role must not execute the Shericeri business-context RPC';
  END IF;
  IF NOT has_function_privilege('authenticated','public.shericeri_read_business_context(uuid,integer)','EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated role must execute the Shericeri business-context RPC';
  END IF;
  IF (SELECT prosecdef FROM pg_proc WHERE oid='public.shericeri_read_business_context(uuid,integer)'::regprocedure) THEN
    RAISE EXCEPTION 'Shericeri business-context RPC must remain SECURITY INVOKER';
  END IF;
END $$;

INSERT INTO auth.users (id,raw_user_meta_data)
VALUES
  ('20000000-0000-4000-8000-000000000101','{"full_name":"Shericeri Context Owner"}'::jsonb),
  ('20000000-0000-4000-8000-000000000102','{"full_name":"Shericeri Context Inventory Member"}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.sessions (id,user_id)
VALUES
  ('30000000-0000-4000-8000-000000000101','20000000-0000-4000-8000-000000000101'),
  ('30000000-0000-4000-8000-000000000102','20000000-0000-4000-8000-000000000102')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.merchants (id,user_id,name,shericeri_id,country,currency)
VALUES (
  '10000000-0000-4000-8000-000000000101',
  '20000000-0000-4000-8000-000000000101',
  'Disposable Shericeri Context Fixture',
  765439,
  'RW',
  'RWF'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.merchant_device_sessions
  (merchant_id,user_id,session_id,device_id,device_name,platform)
VALUES
  ('10000000-0000-4000-8000-000000000101','20000000-0000-4000-8000-000000000101',
   '30000000-0000-4000-8000-000000000101','sheri-context-owner-device','Shericeri Context Owner','CI'),
  ('10000000-0000-4000-8000-000000000101','20000000-0000-4000-8000-000000000102',
   '30000000-0000-4000-8000-000000000102','sheri-context-inventory-device','Shericeri Context Inventory Member','CI')
ON CONFLICT (merchant_id,session_id) DO NOTHING;

INSERT INTO public.merchant_members
  (merchant_id,user_id,full_name,role,permissions,status,created_by)
VALUES (
  '10000000-0000-4000-8000-000000000101',
  '20000000-0000-4000-8000-000000000102',
  'Shericeri Context Inventory Member',
  'cashier',
  '{"view_inventory":true}'::jsonb,
  'active',
  '20000000-0000-4000-8000-000000000101'
)
ON CONFLICT (merchant_id,user_id) DO UPDATE
SET permissions=excluded.permissions,status='active';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000101',true);
SELECT set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000101","session_id":"30000000-0000-4000-8000-000000000101"}',true);

DO $$
DECLARE
  v_context jsonb;
BEGIN
  v_context := public.shericeri_read_business_context(
    '10000000-0000-4000-8000-000000000101',30
  );
  IF v_context->>'read_only' IS DISTINCT FROM 'true'
     OR v_context#>>'{sales,access}' IS DISTINCT FROM 'allowed'
     OR v_context#>>'{inventory,access}' IS DISTINCT FROM 'allowed'
     OR v_context#>>'{expenses,access}' IS DISTINCT FROM 'allowed' THEN
    RAISE EXCEPTION 'Owner context did not expose the expected authorized read-only sections: %',v_context;
  END IF;
  IF v_context#>>'{merchant,currency}' IS DISTINCT FROM 'RWF'
     OR v_context#>>'{window,timezone}' IS DISTINCT FROM 'UTC' THEN
    RAISE EXCEPTION 'Merchant currency or explicit reporting timezone is missing: %',v_context;
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000102',true);
SELECT set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"20000000-0000-4000-8000-000000000102","session_id":"30000000-0000-4000-8000-000000000102"}',true);

DO $$
DECLARE
  v_context jsonb;
  v_denied boolean := false;
BEGIN
  v_context := public.shericeri_read_business_context(
    '10000000-0000-4000-8000-000000000101',30
  );
  IF v_context->>'read_only' IS DISTINCT FROM 'true'
     OR v_context#>>'{inventory,access}' IS DISTINCT FROM 'allowed'
     OR v_context#>>'{sales,access}' IS DISTINCT FROM 'not_authorized'
     OR v_context#>>'{expenses,access}' IS DISTINCT FROM 'not_authorized' THEN
    RAISE EXCEPTION 'Inventory-only member received an incorrect permission-scoped context: %',v_context;
  END IF;

  BEGIN
    PERFORM public.shericeri_read_business_context(
      '10000000-0000-4000-8000-000000000199',30
    );
  EXCEPTION WHEN SQLSTATE '42501' THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'A member was able to read a merchant outside their membership';
  END IF;
END $$;

ROLLBACK;
