create or replace function public.shericeri_read_business_context(
  p_merchant_id uuid,
  p_window_days integer default 30
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $function$
declare
  v_merchant record;
  v_window_days integer := coalesce(p_window_days, 30);
  v_to timestamptz := now();
  v_from timestamptz;
  v_today_start timestamptz;
  v_7d_start timestamptz;
  v_30d_start timestamptz;
  v_sales_allowed boolean;
  v_inventory_allowed boolean;
  v_expenses_allowed boolean;
  v_sales jsonb;
  v_inventory jsonb;
  v_expenses jsonb;
begin
  if auth.uid() is null then
    raise exception 'A signed-in user is required' using errcode = '28000';
  end if;
  if p_merchant_id is null then
    raise exception 'A merchant ID is required' using errcode = '22004';
  end if;
  if v_window_days not in (1, 7, 30) then
    raise exception 'The reporting window must be 1, 7, or 30 days' using errcode = '22023';
  end if;
  if not private.user_can_access_merchant(p_merchant_id, 'view_dashboard') then
    raise exception 'Merchant access is not authorized for this session' using errcode = '42501';
  end if;

  select m.id, m.name, m.currency, m.country, m.updated_at
    into v_merchant
  from public.merchants m
  where m.id = p_merchant_id;
  if not found then
    raise exception 'Merchant is unavailable to this session' using errcode = '42501';
  end if;

  v_from := v_to - make_interval(days => v_window_days);
  v_today_start := date_trunc('day', v_to at time zone 'UTC') at time zone 'UTC';
  v_7d_start := v_to - interval '7 days';
  v_30d_start := v_to - interval '30 days';
  v_sales_allowed := private.user_can_access_merchant(p_merchant_id, 'view_sales');
  v_inventory_allowed := private.user_can_access_merchant(p_merchant_id, 'view_inventory');
  v_expenses_allowed := private.user_can_access_merchant(p_merchant_id, 'view_expenses');

  if v_sales_allowed then
    select jsonb_build_object(
      'access', 'allowed',
      'complete', true,
      'periods', jsonb_build_object(
        'today', jsonb_build_object(
          'row_count', count(*) filter (where s.created_at >= v_today_start)::integer,
          'revenue', coalesce(sum(s.qty::numeric * s.price) filter (where s.created_at >= v_today_start), 0)::text,
          'cost_of_goods', coalesce(sum(s.qty::numeric * s.cost) filter (where s.created_at >= v_today_start), 0)::text,
          'sales_line_margin_before_expenses', coalesce(sum(s.qty::numeric * (s.price - s.cost)) filter (where s.created_at >= v_today_start), 0)::text
        ),
        'last_7_days', jsonb_build_object(
          'row_count', count(*) filter (where s.created_at >= v_7d_start)::integer,
          'revenue', coalesce(sum(s.qty::numeric * s.price) filter (where s.created_at >= v_7d_start), 0)::text,
          'cost_of_goods', coalesce(sum(s.qty::numeric * s.cost) filter (where s.created_at >= v_7d_start), 0)::text,
          'sales_line_margin_before_expenses', coalesce(sum(s.qty::numeric * (s.price - s.cost)) filter (where s.created_at >= v_7d_start), 0)::text
        ),
        'last_30_days', jsonb_build_object(
          'row_count', count(*)::integer,
          'revenue', coalesce(sum(s.qty::numeric * s.price), 0)::text,
          'cost_of_goods', coalesce(sum(s.qty::numeric * s.cost), 0)::text,
          'sales_line_margin_before_expenses', coalesce(sum(s.qty::numeric * (s.price - s.cost)), 0)::text
        )
      ),
      'latest_activity_at', max(s.created_at)
    ) into v_sales
    from public.sales s
    where s.merchant_id = p_merchant_id
      and s.created_at >= v_30d_start and s.created_at <= v_to
      and s.voided = false;
  else
    v_sales := jsonb_build_object('access', 'not_authorized');
  end if;

  if v_inventory_allowed then
    select jsonb_build_object(
      'access', 'allowed', 'complete', true,
      'product_count', count(*)::integer,
      'low_stock_count', count(*) filter (where p.stock <= p.reorder)::integer,
      'out_of_stock_count', count(*) filter (where p.stock = 0)::integer,
      'product_expiry_date_past_count', count(*) filter (where p.expiry_date is not null and p.expiry_date < current_date)::integer,
      'latest_activity_at', max(p.created_at),
      'low_stock_examples', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', left(low.name, 80), 'stock', low.stock, 'reorder_level', low.reorder
        ) order by low.stock asc, low.name asc)
        from (
          select p2.name, p2.stock, p2.reorder
          from public.products p2
          where p2.merchant_id = p_merchant_id and p2.deleted = false
            and p2.stock <= p2.reorder
          order by p2.stock asc, p2.name asc
          limit 10
        ) low
      ), '[]'::jsonb)
    ) into v_inventory
    from public.products p
    where p.merchant_id = p_merchant_id and p.deleted = false;
  else
    v_inventory := jsonb_build_object('access', 'not_authorized');
  end if;

  if v_expenses_allowed then
    select jsonb_build_object(
      'access', 'allowed',
      'complete', true,
      'periods', jsonb_build_object(
        'today', jsonb_build_object(
          'row_count', count(*) filter (where e.created_at >= v_today_start)::integer,
          'total_amount', coalesce(sum(e.amount) filter (where e.created_at >= v_today_start), 0)::text
        ),
        'last_7_days', jsonb_build_object(
          'row_count', count(*) filter (where e.created_at >= v_7d_start)::integer,
          'total_amount', coalesce(sum(e.amount) filter (where e.created_at >= v_7d_start), 0)::text
        ),
        'last_30_days', jsonb_build_object(
          'row_count', count(*)::integer,
          'total_amount', coalesce(sum(e.amount), 0)::text
        )
      ),
      'latest_activity_at', max(e.created_at),
      'category_breakdown', coalesce((
        select jsonb_agg(jsonb_build_object(
          'category', grouped.cat, 'amount', grouped.total_amount::text, 'count', grouped.row_count
        ) order by grouped.total_amount desc, grouped.cat)
        from (
          select e2.cat, sum(e2.amount) as total_amount, count(*)::integer as row_count
          from public.expenses e2
          where e2.merchant_id = p_merchant_id and e2.deleted = false
            and e2.created_at >= v_30d_start and e2.created_at <= v_to
          group by e2.cat
          order by sum(e2.amount) desc, e2.cat
          limit 8
        ) grouped
      ), '[]'::jsonb)
    ) into v_expenses
    from public.expenses e
    where e.merchant_id = p_merchant_id and e.deleted = false
      and e.created_at >= v_30d_start and e.created_at <= v_to;
  else
    v_expenses := jsonb_build_object('access', 'not_authorized');
  end if;

  return jsonb_build_object(
    'schema_version', 1,
    'read_only', true,
    'merchant', jsonb_build_object(
      'name', v_merchant.name, 'currency', v_merchant.currency,
      'country', v_merchant.country, 'updated_at', v_merchant.updated_at
    ),
    'window', jsonb_build_object(
      'selected_days', v_window_days, 'from', v_from, 'to', v_to, 'timezone', 'UTC'
    ),
    'generated_at', v_to,
    'sales', v_sales,
    'inventory', v_inventory,
    'expenses', v_expenses,
    'limitations', jsonb_build_array(
      'This is a cloud snapshot, not a guarantee that an offline device has synchronized every local change.',
      'Sales and expense periods are UTC calendar today, rolling 7 days and rolling 30 days.',
      'Sales-line margin uses the cost snapshot stored on each sale line; it is not net profit or an official ledger financial statement.',
      'Expense totals exclude deleted expenses; sales totals exclude voided sales.',
      'Currency amounts are returned as exact decimal strings; do not round or infer another currency.',
      'Only the ten most urgent low-stock examples are included; aggregate counts cover all visible products.'
    )
  );
end;
$function$;

revoke all on function public.shericeri_read_business_context(uuid, integer) from public;
revoke all on function public.shericeri_read_business_context(uuid, integer) from anon;
grant execute on function public.shericeri_read_business_context(uuid, integer) to authenticated;
