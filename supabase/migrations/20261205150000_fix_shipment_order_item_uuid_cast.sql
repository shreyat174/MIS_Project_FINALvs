-- JSON ->> returns text, but public.order_items.id and
-- public.shipment_items.order_item_id are UUIDs.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'order_items'
      and column_name = 'id' and udt_name = 'uuid'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'shipment_items'
      and column_name = 'order_item_id' and udt_name = 'uuid'
  ) then
    raise exception 'Refusing to replace shipment RPC: expected UUID order-item columns were not found.';
  end if;
end;
$$;

create or replace function public.create_order_shipment(
  p_order_id text,
  p_code text,
  p_status text,
  p_estimated_dispatch date,
  p_estimated_delivery date,
  p_lines jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_role text;
  v_shipment_id text := pg_catalog.gen_random_uuid()::text;
  v_order_code text;
  v_dealer_id text;
  v_record_type text;
  v_code text := nullif(pg_catalog.btrim(p_code), '');
  v_uuid_pattern constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  select p.role into v_role
  from public.profiles as p
  where p.id = (select auth.uid())
    and p.is_active is true;
  if v_role is null or v_role not in ('employee', 'admin') then
    raise exception 'An active internal MIS profile is required.' using errcode = '42501';
  end if;

  select o.code, o.dealer_id, o.record_type
    into v_order_code, v_dealer_id, v_record_type
  from public.orders as o
  where o.id = p_order_id
  for update;
  if not found or v_record_type <> 'Confirmed order' then
    raise exception 'A confirmed order is required before creating a shipment.' using errcode = '22023';
  end if;
  if v_code is null then
    raise exception 'A shipment number is required.' using errcode = '22023';
  end if;
  if p_status is null or p_status not in ('Preparing', 'Dispatched', 'In transit') then
    raise exception 'Choose a valid initial shipment status.' using errcode = '22023';
  end if;
  if p_estimated_dispatch is null or p_estimated_delivery is null or p_estimated_delivery < p_estimated_dispatch then
    raise exception 'Valid estimated dispatch and delivery dates are required.' using errcode = '22023';
  end if;
  if p_lines is null or pg_catalog.jsonb_typeof(p_lines) <> 'array' then
    raise exception 'Shipment lines must be a JSON array.' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_lines) = 0 then
    raise exception 'Allocate at least one order line to this shipment.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_lines) as line(item)
    where coalesce(line.item ->> 'order_item_id', '') = ''
       or not (line.item ->> 'order_item_id' ~* v_uuid_pattern)
       or case when coalesce(line.item ->> 'quantity', '') ~ '^[0-9]+$'
          then (line.item ->> 'quantity')::numeric < 1
            or (line.item ->> 'quantity')::numeric > 2147483647
          else true end
       or not exists (
         select 1 from public.order_items as oi
         where oi.id = case
           when coalesce(line.item ->> 'order_item_id', '') ~* v_uuid_pattern
             then (line.item ->> 'order_item_id')::uuid
           else null
         end
           and oi.order_id = p_order_id
       )
  ) then
    raise exception 'Every shipment line must reference an order line and a positive whole-number quantity.' using errcode = '22023';
  end if;

  if (select pg_catalog.count(*) from pg_catalog.jsonb_array_elements(p_lines)) <>
     (select pg_catalog.count(distinct case
        when line.item ->> 'order_item_id' ~* v_uuid_pattern
          then (line.item ->> 'order_item_id')::uuid
        else null
      end) from pg_catalog.jsonb_array_elements(p_lines) as line(item)) then
    raise exception 'Each order line may appear only once per shipment.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.shipments as old_shipment
    where old_shipment.order_id = p_order_id
      and not exists (select 1 from public.shipment_items as old_line where old_line.shipment_id = old_shipment.id)
  ) or exists (
    select 1
    from public.shipment_items as old_line
    join public.shipments as old_shipment on old_shipment.id = old_line.shipment_id
    where old_shipment.order_id = p_order_id and old_line.order_item_id is null
  ) then
    raise exception 'An existing shipment has no usable order-line allocation. Reconcile that shipment before adding another.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_lines) as line(item)
    join public.order_items as oi
      on oi.id = (line.item ->> 'order_item_id')::uuid
    where (line.item ->> 'quantity')::integer > oi.quantity - coalesce((
      select pg_catalog.sum(si.quantity)::integer
      from public.shipment_items as si
      join public.shipments as s on s.id = si.shipment_id
      where s.order_id = p_order_id and si.order_item_id = oi.id
    ), 0)
  ) then
    raise exception 'Shipment quantities cannot exceed the unshipped order quantities.' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('mis-shipment-code-' || pg_catalog.lower(v_code)));
  if exists (select 1 from public.shipments s where pg_catalog.lower(s.code) = pg_catalog.lower(v_code)) then
    raise exception 'Shipment number already exists.' using errcode = '23505';
  end if;

  insert into public.shipments (
    id, order_id, code, status, estimated_dispatch, estimated_delivery,
    actual_dispatch, updated_by
  ) values (
    v_shipment_id, p_order_id, v_code, p_status, p_estimated_dispatch, p_estimated_delivery,
    case when p_status in ('Dispatched', 'In transit') then current_date else null end,
    (select auth.uid())
  );

  insert into public.shipment_items (shipment_id, order_item_id, product_id, quantity)
  select v_shipment_id, oi.id, oi.product_id, (line.item ->> 'quantity')::integer
  from pg_catalog.jsonb_array_elements(p_lines) as line(item)
  join public.order_items as oi
    on oi.id = (line.item ->> 'order_item_id')::uuid;

  if p_status in ('Dispatched', 'In transit') then
    update public.orders set status = 'Partially shipped' where id = p_order_id;
  end if;

  insert into public.order_updates (order_id, created_by, message, update_type, visibility)
  values (p_order_id, (select auth.uid()), 'Shipment ' || v_code || ' created with status ' || p_status || '.', 'Shipment', 'dealer');
  insert into public.notifications (id, audience, dealer_id, title, type, path)
  values (pg_catalog.gen_random_uuid()::text, 'client', v_dealer_id, 'Shipment ' || v_code || ' added to ' || v_order_code, 'Shipment', '/client/orders/' || p_order_id);

  return v_shipment_id;
end;
$function$;

grant execute on function public.create_order_shipment(text, text, text, date, date, jsonb) to authenticated;
