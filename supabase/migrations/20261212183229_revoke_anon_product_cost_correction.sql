-- Ensure the product-cost correction RPC is never exposed to anonymous clients.
-- The function body independently requires both inventory and finance permissions.
REVOKE ALL ON FUNCTION public.shericeri_correct_product_cost(uuid,uuid,numeric,numeric,text,uuid,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shericeri_correct_product_cost(uuid,uuid,numeric,numeric,text,uuid,date) TO authenticated;
