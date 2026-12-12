-- Harden the preview RPC surface without changing function bodies or business logic.
-- SECURITY DEFINER trigger and RPC functions must not inherit broad client EXECUTE grants.
REVOKE ALL ON FUNCTION public.capture_inventory_movement() FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.set_merchant_member_pin(uuid,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_merchant_member_pin(uuid,text) TO service_role;

REVOKE ALL ON FUNCTION public.verify_merchant_member_pin(uuid,text,text,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_merchant_member_pin(uuid,text,text,text) TO service_role;

REVOKE ALL ON FUNCTION public.shericeri_is_auth_session_active(uuid,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_is_auth_session_active(uuid,uuid) TO service_role;

REVOKE ALL ON FUNCTION public.shericeri_adjust_product_stock(uuid,uuid,integer,integer,text,text,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_adjust_product_stock(uuid,uuid,integer,integer,text,text,uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_delete_ordered_purchase(uuid,uuid,text,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_delete_ordered_purchase(uuid,uuid,text,uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_ensure_operational_accounts(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_ensure_operational_accounts(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_get_accounting_snapshot(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_get_accounting_snapshot(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_get_inventory_movement_report(uuid,date,date) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_get_inventory_movement_report(uuid,date,date) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_list_device_sessions(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_list_device_sessions(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_register_device_session(uuid,text,text,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_register_device_session(uuid,text,text,text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_revoke_device_session(uuid,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_revoke_device_session(uuid,uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_sync_journal_batch(uuid,uuid,date,text,text,uuid,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_sync_journal_batch(uuid,uuid,date,text,text,uuid,jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_sync_purchase_stock(jsonb,uuid,integer,numeric,integer,numeric) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_sync_purchase_stock(jsonb,uuid,integer,numeric,integer,numeric) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_sync_sale_cart(jsonb,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_sync_sale_cart(jsonb,jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_sync_sale_stock(jsonb,uuid,integer,integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_sync_sale_stock(jsonb,uuid,integer,integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_void_sale(uuid,uuid,uuid,text,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_void_sale(uuid,uuid,uuid,text,uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shericeri_write_audit(uuid,uuid,text,text,uuid,text,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shericeri_write_audit(uuid,uuid,text,text,uuid,text,jsonb) TO authenticated, service_role;
