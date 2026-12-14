-- Enforce owner device/session authorization at the database boundary.
-- The app already registers an owner device before exposing the online workspace.
-- Keep offline-first local access unchanged; this helper gates authenticated RPCs.
CREATE OR REPLACE FUNCTION private.user_can_access_merchant(
  p_merchant_id uuid,
  p_permission text DEFAULT 'view_dashboard'::text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  select exists(
    select 1
    from public.merchants m
    where m.id=p_merchant_id
      and m.user_id=(select auth.uid())
      and exists(
        select 1
        from public.merchant_device_sessions ds
        where ds.merchant_id=m.id
          and ds.user_id=m.user_id
          and ds.session_id=nullif(auth.jwt()->>'session_id','')::uuid
          and ds.revoked_at is null
          and exists(
            select 1
            from auth.sessions a
            where a.id=ds.session_id
              and a.user_id=ds.user_id
          )
      )
  )
  or exists(
    select 1
    from public.merchant_members mm
    where mm.merchant_id=p_merchant_id
      and mm.user_id=(select auth.uid())
      and mm.status='active'
      and exists(
        select 1
        from public.merchant_device_sessions ds
        where ds.merchant_id=mm.merchant_id
          and ds.user_id=mm.user_id
          and ds.session_id=nullif(auth.jwt()->>'session_id','')::uuid
          and ds.revoked_at is null
          and exists(
            select 1
            from auth.sessions a
            where a.id=ds.session_id
              and a.user_id=ds.user_id
          )
      )
      and (
        (mm.role='admin' and p_permission<>'manage_owner')
        or (
          coalesce((mm.permissions->>p_permission)::boolean,false)
          and (p_permission not in ('manage_team','manage_sales') or mm.role='manager')
        )
        or p_permission in ('view_dashboard','member_active')
        or (
          p_permission='view_inventory'
          and (
            coalesce((mm.permissions->>'create_sale')::boolean,false)
            or coalesce((mm.permissions->>'manage_inventory')::boolean,false)
          )
        )
      )
  );
$function$;

REVOKE ALL ON FUNCTION private.user_can_access_merchant(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.user_can_access_merchant(uuid,text) TO authenticated;
