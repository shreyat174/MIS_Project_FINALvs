-- MIS security baseline migration
-- Applies the agreed access model:
--   client/dealer: own dealer records only
--   employee: all dealer operational records
--   admin: full administrative access
-- Employee-to-dealer assignments are intentionally not used.
--
-- IMPORTANT:
--   This migration separates internal commercial order fields from dealer-visible
--   orders before granting authenticated users access to order rows. Legacy
--   overall_note values remain private; new dealer submissions use dealer_note.

begin;

-- -----------------------------------------------------------------------------
-- 1. Helper functions. SECURITY DEFINER avoids RLS recursion when policies need
--    to inspect the signed-in user's profile.
-- -----------------------------------------------------------------------------

create or replace function public.current_user_dealer_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.dealer_id
  from public.profiles as p
  where p.id = (select auth.uid())
    and p.is_active is true
  limit 1;
$$;

create or replace function public.is_admin_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

create or replace function public.is_internal_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() in ('employee', 'admin'), false);
$$;

create or replace function public.can_access_dealer(p_dealer_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.current_user_role() in ('employee', 'admin') then true
    when public.current_user_role() = 'client'
      then p_dealer_id is not null
       and p_dealer_id = public.current_user_dealer_id()
    else false
  end;
$$;

-- Enforce one shared client login per dealer. Employee/admin profiles keep NULL.
create unique index if not exists profiles_one_client_login_per_dealer
  on public.profiles (dealer_id)
  where role = 'client' and dealer_id is not null;

revoke all on function public.current_user_dealer_id() from public, anon;
revoke all on function public.is_admin_user() from public, anon;
revoke all on function public.is_internal_user() from public, anon;
revoke all on function public.can_access_dealer(text) from public, anon;
grant execute on function public.current_user_dealer_id() to authenticated;
grant execute on function public.is_admin_user() to authenticated;
grant execute on function public.is_internal_user() to authenticated;
grant execute on function public.can_access_dealer(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Separate internal commercial order information from dealer-visible orders.
--    This is necessary because RLS filters rows, not individual columns.
-- -----------------------------------------------------------------------------

create table if not exists public.order_commercial (
  order_id text primary key references public.orders(id) on delete cascade,
  commercial_stage text,
  commercial_approval text,
  commercial_updated_by text,
  commercial_updated_at timestamptz,
  commercial_notes jsonb not null default '[]'::jsonb,
  internal_note text,
  converted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep future dealer-submitted notes separate from legacy/internal overall_note.
alter table public.orders
  add column if not exists dealer_note text;

-- Preserve any existing commercial values before removing the old columns.
insert into public.order_commercial (
  order_id,
  commercial_stage,
  commercial_approval,
  commercial_updated_by,
  commercial_updated_at,
  internal_note,
  converted_by
)
select
  o.id,
  o.commercial_stage,
  o.commercial_approval,
  o.commercial_updated_by,
  o.commercial_updated_at,
  o.overall_note,
  o.converted_by
from public.orders as o
on conflict (order_id) do update set
  commercial_stage = excluded.commercial_stage,
  commercial_approval = excluded.commercial_approval,
  commercial_updated_by = excluded.commercial_updated_by,
  commercial_updated_at = excluded.commercial_updated_at,
  internal_note = excluded.internal_note,
  converted_by = excluded.converted_by,
  updated_at = now();

alter table public.orders
  drop column if exists commercial_stage,
  drop column if exists commercial_approval,
  drop column if exists commercial_updated_by,
  drop column if exists commercial_updated_at,
  drop column if exists overall_note,
  drop column if exists converted_by;

-- Order updates default to internal-only. The frontend must explicitly set
-- visibility='dealer' for an update intended for the dealer portal.
alter table public.order_updates
  add column if not exists visibility text not null default 'internal';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'order_updates_visibility_check'
      and conrelid = 'public.order_updates'::regclass
  ) then
    alter table public.order_updates
      add constraint order_updates_visibility_check
      check (visibility in ('dealer', 'internal')) not valid;
  end if;
end $$;

-- Create a request and its lines atomically. Dealers may submit only for their
-- own profile dealer; internal users may submit for a selected dealer.
create or replace function public.submit_order_request(
  p_dealer_id text,
  p_dealer_note text,
  p_items jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_dealer_id text;
  v_user_name text;
  v_order_id text := pg_catalog.gen_random_uuid()::text;
  v_year text := pg_catalog.to_char(current_date, 'YYYY');
  v_sequence integer;
  v_code text;
begin
  select p.role, p.dealer_id, p.full_name
    into v_role, v_dealer_id, v_user_name
  from public.profiles as p
  where p.id = (select auth.uid())
    and p.is_active is true;

  if v_role is null then
    raise exception 'An active MIS profile is required.' using errcode = '42501';
  end if;

  if v_role = 'client' then
    if v_dealer_id is null or (p_dealer_id is not null and p_dealer_id <> v_dealer_id) then
      raise exception 'A dealer may submit requests only for its own account.' using errcode = '42501';
    end if;
  elsif v_role in ('employee', 'admin') then
    if p_dealer_id is null or not exists (
      select 1 from public.dealers d where d.id = p_dealer_id
    ) then
      raise exception 'A valid dealer is required.' using errcode = '22023';
    end if;
    v_dealer_id := p_dealer_id;
  else
    raise exception 'This MIS role cannot submit requests.' using errcode = '42501';
  end if;

  if p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array' then
    raise exception 'Request lines must be a JSON array.' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_items) = 0 then
    raise exception 'At least one request line is required.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_items) as line(item)
    where case when coalesce(line.item ->> 'quantity', '') ~ '^[0-9]+$'
              then (line.item ->> 'quantity')::numeric else 0 end < 1
       or not exists (
         select 1 from public.products p
         where p.id = line.item ->> 'product_id'
           and p.active is true
       )
  ) then
    raise exception 'Every request line must contain an active product and positive quantity.' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('mis-request-code-' || v_year));
  select coalesce(max(
    case when o.code ~ ('^REQ-' || v_year || '-[0-9]+$')
      then pg_catalog.split_part(o.code, '-', 3)::integer end
  ), 0) + 1
    into v_sequence
  from public.orders as o;
  v_code := 'REQ-' || v_year || '-' || pg_catalog.lpad(v_sequence::text, 4, '0');

  insert into public.orders (
    id, code, dealer_id, order_date, source, record_type, status,
    payment_status, created_by, dealer_note
  ) values (
    v_order_id, v_code, v_dealer_id, current_date,
    case when v_role = 'client' then 'Dealer request' else 'Employee entered' end,
    'Request', 'Request submitted', 'Not applicable until confirmation',
    (select auth.uid()), case when v_role = 'client' then nullif(pg_catalog.btrim(p_dealer_note), '') else null end
  );

  insert into public.order_items (order_id, product_id, quantity, application_note)
  select
    v_order_id,
    line.item ->> 'product_id',
    (line.item ->> 'quantity')::integer,
    nullif(pg_catalog.btrim(line.item ->> 'application_note'), '')
  from pg_catalog.jsonb_array_elements(p_items) as line(item);

  insert into public.order_commercial (
    order_id, commercial_stage, commercial_approval,
    commercial_updated_by, commercial_updated_at, commercial_notes, internal_note
  ) values (
    v_order_id, 'Awaiting review', 'Not submitted', v_user_name,
    pg_catalog.now(), '[]'::jsonb,
    case when v_role in ('employee', 'admin') then nullif(pg_catalog.btrim(p_dealer_note), '') else null end
  );

  insert into public.order_updates (order_id, created_by, message, update_type, visibility)
  values (
    v_order_id, (select auth.uid()),
    'Your request has been submitted. Our team will review your requirements and follow up.',
    'Request', 'dealer'
  );

  insert into public.notifications (id, audience, dealer_id, title, type, path)
  values (
    pg_catalog.gen_random_uuid()::text, 'internal', v_dealer_id,
    'New request ' || v_code || ' requires review', 'Request',
    '/internal/orders/' || v_order_id
  );

  return v_order_id;
end;
$$;

-- Internal decisions run in the database so approval and conversion cannot be
-- forged by changing browser state or by a client calling the REST table API.
create or replace function public.approve_order_request(
  p_order_id text,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_user_name text;
  v_record_type text;
  v_converted_order_id text;
  v_approval text;
  v_note text;
begin
  select p.role,
         coalesce(nullif(pg_catalog.btrim(p.full_name), ''), (select auth.jwt()) ->> 'email', 'Internal user')
    into v_role, v_user_name
  from public.profiles as p
  where p.id = (select auth.uid())
    and p.is_active is true;

  if v_role is null or v_role not in ('employee', 'admin') then
    raise exception 'An active internal MIS profile is required.' using errcode = '42501';
  end if;

  select o.record_type, o.converted_order_id
    into v_record_type, v_converted_order_id
  from public.orders as o
  where o.id = p_order_id
  for update;

  if not found or v_record_type <> 'Request' or v_converted_order_id is not null then
    raise exception 'Only an unconverted request can be approved.' using errcode = '22023';
  end if;

  select oc.commercial_approval
    into v_approval
  from public.order_commercial as oc
  where oc.order_id = p_order_id
  for update;

  if not found then
    raise exception 'The request has no internal commercial record.' using errcode = '22023';
  end if;

  if v_approval = 'Approved' then
    return;
  end if;

  v_note := coalesce(nullif(pg_catalog.btrim(p_note), ''), 'Commercial terms approved by an authorized internal user.');

  update public.order_commercial as oc
  set commercial_stage = 'Terms approved',
      commercial_approval = 'Approved',
      commercial_updated_by = v_user_name,
      commercial_updated_at = pg_catalog.now(),
      commercial_notes = (case
        when pg_catalog.jsonb_typeof(oc.commercial_notes) = 'array' then oc.commercial_notes
        else '[]'::jsonb
      end) || pg_catalog.jsonb_build_array(v_note),
      updated_at = pg_catalog.now()
  where oc.order_id = p_order_id;

  insert into public.order_updates (order_id, created_by, message, update_type, visibility)
  values (p_order_id, (select auth.uid()), 'Commercial terms were approved internally.', 'Commercial', 'internal');
end;
$$;

create or replace function public.convert_order_request(p_order_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_user_name text;
  v_dealer_id text;
  v_source text;
  v_dealer_note text;
  v_request_code text;
  v_existing_order_id text;
  v_approval text;
  v_notes jsonb;
  v_internal_note text;
  v_year text := pg_catalog.to_char(current_date, 'YYYY');
  v_sequence integer;
  v_order_code text;
  v_order_id text := pg_catalog.gen_random_uuid()::text;
begin
  select p.role,
         coalesce(nullif(pg_catalog.btrim(p.full_name), ''), (select auth.jwt()) ->> 'email', 'Internal user')
    into v_role, v_user_name
  from public.profiles as p
  where p.id = (select auth.uid())
    and p.is_active is true;

  if v_role is null or v_role not in ('employee', 'admin') then
    raise exception 'An active internal MIS profile is required.' using errcode = '42501';
  end if;

  select o.dealer_id, o.source, o.dealer_note, o.code, o.record_type, o.converted_order_id
    into v_dealer_id, v_source, v_dealer_note, v_request_code, v_approval, v_existing_order_id
  from public.orders as o
  where o.id = p_order_id
  for update;

  if not found then
    raise exception 'Request not found.' using errcode = '22023';
  end if;

  if v_approval <> 'Request' then
    raise exception 'Only a request can be converted.' using errcode = '22023';
  end if;

  if v_existing_order_id is not null then
    return v_existing_order_id;
  end if;

  select oc.commercial_approval, oc.commercial_notes, oc.internal_note
    into v_approval, v_notes, v_internal_note
  from public.order_commercial as oc
  where oc.order_id = p_order_id
  for update;

  if not found or v_approval <> 'Approved' then
    raise exception 'Commercial terms must be approved before conversion.' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('mis-order-code-' || v_year));
  select coalesce(max(
    case when o.code ~ ('^ORD-' || v_year || '-[0-9]+$')
      then pg_catalog.split_part(o.code, '-', 3)::integer end
  ), 0) + 1
    into v_sequence
  from public.orders as o;
  v_order_code := 'ORD-' || v_year || '-' || pg_catalog.lpad(v_sequence::text, 4, '0');

  insert into public.orders (
    id, code, dealer_id, order_date, source, record_type, status,
    payment_status, created_by, dealer_note, originating_request_id
  ) values (
    v_order_id, v_order_code, v_dealer_id, current_date, v_source,
    'Confirmed order', 'Processing and fulfilment', 'Payment schedule pending',
    (select auth.uid()), v_dealer_note, p_order_id
  );

  insert into public.order_items (order_id, product_id, quantity, application_note)
  select v_order_id, oi.product_id, oi.quantity, oi.application_note
  from public.order_items as oi
  where oi.order_id = p_order_id;

  update public.orders as o
  set converted_order_id = v_order_id,
      converted_at = pg_catalog.now(),
      status = 'Converted to confirmed order'
  where o.id = p_order_id;

  update public.order_commercial as oc
  set commercial_stage = 'Converted to order',
      commercial_updated_by = v_user_name,
      commercial_updated_at = pg_catalog.now(),
      commercial_notes = (case
        when pg_catalog.jsonb_typeof(oc.commercial_notes) = 'array' then oc.commercial_notes
        else '[]'::jsonb
      end) || pg_catalog.jsonb_build_array('Approved request converted to a confirmed order.'),
      converted_by = (select auth.uid()),
      updated_at = pg_catalog.now()
  where oc.order_id = p_order_id;

  insert into public.order_commercial (
    order_id, commercial_stage, commercial_approval, commercial_updated_by,
    commercial_updated_at, commercial_notes, internal_note, converted_by
  ) values (
    v_order_id, 'Converted to order', 'Approved', v_user_name,
    pg_catalog.now(), coalesce(v_notes, '[]'::jsonb), v_internal_note, (select auth.uid())
  );

  insert into public.order_updates (order_id, created_by, message, update_type, visibility)
  values
    (p_order_id, (select auth.uid()), 'Your request was approved and converted to confirmed order ' || v_order_code || '.', 'Order', 'dealer'),
    (v_order_id, (select auth.uid()), 'Confirmed order created from request ' || v_request_code || '.', 'Order', 'dealer');

  insert into public.notifications (id, audience, dealer_id, title, type, path)
  values (
    pg_catalog.gen_random_uuid()::text, 'client', v_dealer_id,
    v_request_code || ' was converted to confirmed order ' || v_order_code,
    'Order', '/client/orders/' || v_order_id
  );

  return v_order_id;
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
as $$
declare
  v_role text;
  v_shipment_id text := pg_catalog.gen_random_uuid()::text;
  v_order_code text;
  v_dealer_id text;
  v_record_type text;
  v_code text := nullif(pg_catalog.btrim(p_code), '');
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
       or case when coalesce(line.item ->> 'quantity', '') ~ '^[0-9]+$'
          then (line.item ->> 'quantity')::numeric else 0 end < 1
       or not exists (
         select 1 from public.order_items as oi
         where oi.id = line.item ->> 'order_item_id' and oi.order_id = p_order_id
       )
  ) then
    raise exception 'Every shipment line must reference an order line and a positive quantity.' using errcode = '22023';
  end if;
  if (select pg_catalog.count(*) from pg_catalog.jsonb_array_elements(p_lines)) <>
     (select pg_catalog.count(distinct line.item ->> 'order_item_id') from pg_catalog.jsonb_array_elements(p_lines) as line(item)) then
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
    join public.order_items as oi on oi.id = line.item ->> 'order_item_id'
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
  join public.order_items as oi on oi.id = line.item ->> 'order_item_id';

  if p_status in ('Dispatched', 'In transit') then
    update public.orders set status = 'Partially shipped' where id = p_order_id;
  end if;

  insert into public.order_updates (order_id, created_by, message, update_type, visibility)
  values (p_order_id, (select auth.uid()), 'Shipment ' || v_code || ' created with status ' || p_status || '.', 'Shipment', 'dealer');
  insert into public.notifications (id, audience, dealer_id, title, type, path)
  values (pg_catalog.gen_random_uuid()::text, 'client', v_dealer_id, 'Shipment ' || v_code || ' added to ' || v_order_code, 'Shipment', '/client/orders/' || p_order_id);

  return v_shipment_id;
end;
$$;

create or replace function public.advance_order_shipment(p_order_id text, p_shipment_id text, p_expected_status text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_status text;
  v_next_status text;
  v_code text;
  v_order_code text;
  v_dealer_id text;
  v_order_status text;
begin
  select p.role into v_role
  from public.profiles as p
  where p.id = (select auth.uid())
    and p.is_active is true;
  if v_role is null or v_role not in ('employee', 'admin') then
    raise exception 'An active internal MIS profile is required.' using errcode = '42501';
  end if;

  select s.status, s.code, o.code, o.dealer_id
    into v_status, v_code, v_order_code, v_dealer_id
  from public.shipments as s
  join public.orders as o on o.id = s.order_id
  where s.id = p_shipment_id and s.order_id = p_order_id
  for update of s, o;
  if not found then
    raise exception 'Shipment not found for this order.' using errcode = '22023';
  end if;
  if p_expected_status is null or v_status <> p_expected_status then
    raise exception 'Shipment status changed. Refresh the order before advancing it again.' using errcode = '40001';
  end if;

  v_next_status := case v_status
    when 'Preparing' then 'Dispatched'
    when 'Dispatched' then 'In transit'
    when 'In transit' then 'Delivered'
    else null
  end;
  if v_next_status is null then
    raise exception 'This shipment has no further milestone.' using errcode = '22023';
  end if;

  update public.shipments as s
  set status = v_next_status,
      actual_dispatch = case when v_next_status = 'Dispatched' then current_date else s.actual_dispatch end,
      actual_delivery = case when v_next_status = 'Delivered' then current_date else s.actual_delivery end,
      updated_by = (select auth.uid()),
      updated_at = pg_catalog.now()
  where s.id = p_shipment_id;

  if not exists (
    select 1 from public.order_items as oi
    where oi.order_id = p_order_id
      and oi.quantity > coalesce((
        select pg_catalog.sum(si.quantity)::integer
        from public.shipment_items as si
        join public.shipments as s on s.id = si.shipment_id
        where s.order_id = p_order_id and si.order_item_id = oi.id
      ), 0)
  ) and not exists (
    select 1 from public.shipments as s
    where s.order_id = p_order_id and s.status <> 'Delivered'
  ) then
    v_order_status := 'Delivered';
  elsif exists (
    select 1 from public.shipments as s
    where s.order_id = p_order_id and s.status in ('Dispatched', 'In transit', 'Delivered')
  ) then
    v_order_status := 'Partially shipped';
  else
    v_order_status := 'Processing and fulfilment';
  end if;
  update public.orders set status = v_order_status where id = p_order_id;

  insert into public.order_updates (order_id, created_by, message, update_type, visibility)
  values (p_order_id, (select auth.uid()), 'Shipment ' || v_code || ' moved to ' || v_next_status || '.', 'Shipment', 'dealer');
  insert into public.notifications (id, audience, dealer_id, title, type, path)
  values (pg_catalog.gen_random_uuid()::text, 'client', v_dealer_id, 'Shipment ' || v_code || ' is ' || pg_catalog.lower(v_next_status), 'Shipment', '/client/orders/' || p_order_id);

  return v_next_status;
end;
$$;

revoke all on function public.submit_order_request(text, text, jsonb) from public, anon;
grant execute on function public.submit_order_request(text, text, jsonb) to authenticated;
revoke all on function public.approve_order_request(text, text) from public, anon;
grant execute on function public.approve_order_request(text, text) to authenticated;
revoke all on function public.convert_order_request(text) from public, anon;
grant execute on function public.convert_order_request(text) to authenticated;
revoke all on function public.create_order_shipment(text, text, text, date, date, jsonb) from public, anon;
grant execute on function public.create_order_shipment(text, text, text, date, date, jsonb) to authenticated;
revoke all on function public.advance_order_shipment(text, text, text) from public, anon;
grant execute on function public.advance_order_shipment(text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Enable RLS on all application tables, including the new internal table.
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.dealers enable row level security;
alter table public.dealer_assignments enable row level security;
alter table public.products enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_updates enable row level security;
alter table public.order_commercial enable row level security;
alter table public.shipments enable row level security;
alter table public.shipment_items enable row level security;
alter table public.warranty_tickets enable row level security;
alter table public.warranty_updates enable row level security;
alter table public.meetings enable row level security;
alter table public.followups enable row level security;
alter table public.discussions enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- The previous audit found exactly one existing policy. Replace all policies on
-- these application tables so the result is deterministic and repeatable.
do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = any (array[
        'profiles','dealers','dealer_assignments','products','enquiries',
        'enquiry_items','orders','order_items','order_updates','order_commercial',
        'shipments','shipment_items','warranty_tickets','warranty_updates',
        'meetings','followups','discussions','messages','notifications','audit_logs'
      ])
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 4. Least-privilege table grants. RLS policies below determine which rows can
--    actually be read or changed. No browser role receives TRUNCATE/TRIGGER.
-- -----------------------------------------------------------------------------

revoke all privileges on
  public.profiles, public.dealers, public.dealer_assignments, public.products,
  public.enquiries, public.enquiry_items, public.orders, public.order_items,
  public.order_updates, public.order_commercial, public.shipments,
  public.shipment_items, public.warranty_tickets, public.warranty_updates,
  public.meetings, public.followups, public.discussions, public.messages,
  public.notifications, public.audit_logs
 from anon;
revoke all privileges on
  public.profiles, public.dealers, public.dealer_assignments, public.products,
  public.enquiries, public.enquiry_items, public.orders, public.order_items,
  public.order_updates, public.order_commercial, public.shipments,
  public.shipment_items, public.warranty_tickets, public.warranty_updates,
  public.meetings, public.followups, public.discussions, public.messages,
  public.notifications, public.audit_logs
 from authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.dealers,
  public.dealer_assignments,
  public.products,
  public.enquiries,
  public.enquiry_items,
  public.orders,
  public.order_items,
  public.order_updates,
  public.order_commercial,
  public.shipments,
  public.shipment_items,
  public.warranty_tickets,
  public.warranty_updates,
  public.meetings,
  public.followups,
  public.discussions,
  public.messages,
  public.notifications,
  public.audit_logs
 to authenticated;

-- Core order mutations run through validated RPCs. Browser roles can read these
-- records, but cannot forge order state, shipment milestones, or client updates.
revoke insert, update, delete on
  public.orders, public.order_items, public.order_commercial, public.order_updates,
  public.shipments, public.shipment_items
from authenticated;

-- Notification rows are created by trusted workflows; users can change only
-- their own read flag under the row policy below.
revoke insert, update, delete on public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Profiles and dealer directory.
-- -----------------------------------------------------------------------------

create policy profiles_select_self_or_admin
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin_user()));

create policy profiles_admin_update
on public.profiles for update to authenticated
using ((select public.is_admin_user()))
with check ((select public.is_admin_user()));

create policy dealers_select_by_role
on public.dealers for select to authenticated
using ((select public.can_access_dealer(id)));

create policy dealers_admin_insert
on public.dealers for insert to authenticated
with check ((select public.is_admin_user()));

create policy dealers_internal_update
on public.dealers for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy dealers_admin_delete
on public.dealers for delete to authenticated
using ((select public.is_admin_user()));

-- Employee assignments are retained for compatibility but are not used for
-- employee access. Only admins can inspect or change them.
create policy dealer_assignments_admin_all
on public.dealer_assignments for all to authenticated
using ((select public.is_admin_user()))
with check ((select public.is_admin_user()));

-- -----------------------------------------------------------------------------
-- 6. Products.
-- -----------------------------------------------------------------------------

create policy products_read_active_or_internal
on public.products for select to authenticated
using (active is true or (select public.is_internal_user()));

create policy products_admin_insert
on public.products for insert to authenticated
with check ((select public.is_admin_user()));

create policy products_admin_update
on public.products for update to authenticated
using ((select public.is_admin_user()))
with check ((select public.is_admin_user()));

create policy products_admin_delete
on public.products for delete to authenticated
using ((select public.is_admin_user()));

-- -----------------------------------------------------------------------------
-- 7. Enquiries and enquiry lines.
-- -----------------------------------------------------------------------------

create policy enquiries_read_accessible_dealer
on public.enquiries for select to authenticated
using ((select public.can_access_dealer(dealer_id)));

create policy enquiries_insert_accessible_dealer
on public.enquiries for insert to authenticated
with check (
  (select public.can_access_dealer(dealer_id))
  and (
    (select public.is_internal_user())
    or (created_by = (select auth.uid()) and (select public.current_user_role()) = 'client')
  )
);

create policy enquiries_internal_update
on public.enquiries for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy enquiries_admin_delete
on public.enquiries for delete to authenticated
using ((select public.is_admin_user()));

create policy enquiry_items_read_parent_access
on public.enquiry_items for select to authenticated
using (exists (
  select 1 from public.enquiries e
  where e.id = enquiry_id
    and public.can_access_dealer(e.dealer_id)
));

create policy enquiry_items_insert_parent_access
on public.enquiry_items for insert to authenticated
with check (exists (
  select 1 from public.enquiries e
  where e.id = enquiry_id
    and public.can_access_dealer(e.dealer_id)
    and (
      public.is_internal_user()
      or (e.created_by = (select auth.uid()) and public.current_user_role() = 'client')
    )
));

create policy enquiry_items_internal_update
on public.enquiry_items for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy enquiry_items_internal_delete
on public.enquiry_items for delete to authenticated
using ((select public.is_internal_user()));

-- -----------------------------------------------------------------------------
-- 8. Orders and order lines. Commercial fields are in order_commercial, which
--    has no dealer policies.
-- -----------------------------------------------------------------------------

create policy orders_read_accessible_dealer
on public.orders for select to authenticated
using ((select public.can_access_dealer(dealer_id)));

create policy orders_internal_update
on public.orders for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy orders_admin_delete
on public.orders for delete to authenticated
using ((select public.is_admin_user()));

create policy order_commercial_internal_all
on public.order_commercial for all to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy order_items_read_parent_access
on public.order_items for select to authenticated
using (exists (
  select 1 from public.orders o
  where o.id = order_id and public.can_access_dealer(o.dealer_id)
));

create policy order_items_internal_update
on public.order_items for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy order_items_internal_delete
on public.order_items for delete to authenticated
using ((select public.is_internal_user()));

create policy order_updates_read_visible_parent
on public.order_updates for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and public.can_access_dealer(o.dealer_id)
  )
  and (
    (select public.is_internal_user())
    or visibility = 'dealer'
  )
);

create policy order_updates_internal_insert
on public.order_updates for insert to authenticated
with check ((select public.is_internal_user()));

create policy order_updates_internal_update
on public.order_updates for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy order_updates_admin_delete
on public.order_updates for delete to authenticated
using ((select public.is_admin_user()));

-- -----------------------------------------------------------------------------
-- 9. Shipments and shipment lines.
-- -----------------------------------------------------------------------------

create policy shipments_read_parent_access
on public.shipments for select to authenticated
using (exists (
  select 1 from public.orders o
  where o.id = order_id and public.can_access_dealer(o.dealer_id)
));

create policy shipments_internal_insert
on public.shipments for insert to authenticated
with check ((select public.is_internal_user()));

create policy shipments_internal_update
on public.shipments for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy shipments_admin_delete
on public.shipments for delete to authenticated
using ((select public.is_admin_user()));

create policy shipment_items_read_parent_access
on public.shipment_items for select to authenticated
using (exists (
  select 1
  from public.shipments s
  join public.orders o on o.id = s.order_id
  where s.id = shipment_id and public.can_access_dealer(o.dealer_id)
));

create policy shipment_items_internal_insert
on public.shipment_items for insert to authenticated
with check ((select public.is_internal_user()));

create policy shipment_items_internal_update
on public.shipment_items for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy shipment_items_admin_delete
on public.shipment_items for delete to authenticated
using ((select public.is_admin_user()));

-- -----------------------------------------------------------------------------
-- 10. Warranty tickets and updates. Dealer users only see dealer-visible
--     updates. Existing legacy value 'client' is accepted during transition.
-- -----------------------------------------------------------------------------

create policy warranty_tickets_read_accessible_dealer
on public.warranty_tickets for select to authenticated
using ((select public.can_access_dealer(dealer_id)));

create policy warranty_tickets_insert_accessible_dealer
on public.warranty_tickets for insert to authenticated
with check (
  (select public.can_access_dealer(dealer_id))
  and (
    (select public.is_internal_user())
    or (created_by = (select auth.uid()) and (select public.current_user_role()) = 'client')
  )
);

create policy warranty_tickets_internal_update
on public.warranty_tickets for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy warranty_tickets_admin_delete
on public.warranty_tickets for delete to authenticated
using ((select public.is_admin_user()));

create policy warranty_updates_read_visible_parent
on public.warranty_updates for select to authenticated
using (
  exists (
    select 1 from public.warranty_tickets t
    where t.id = ticket_id and public.can_access_dealer(t.dealer_id)
  )
  and (
    (select public.is_internal_user())
    or visibility in ('dealer', 'client')
  )
);

create policy warranty_updates_internal_insert
on public.warranty_updates for insert to authenticated
with check ((select public.is_internal_user()));

create policy warranty_updates_internal_update
on public.warranty_updates for update to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy warranty_updates_admin_delete
on public.warranty_updates for delete to authenticated
using ((select public.is_admin_user()));

-- -----------------------------------------------------------------------------
-- 11. Internal-only operational records.
-- -----------------------------------------------------------------------------

create policy meetings_internal_all
on public.meetings for all to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy followups_internal_all
on public.followups for all to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy discussions_internal_all
on public.discussions for all to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

create policy messages_internal_all
on public.messages for all to authenticated
using ((select public.is_internal_user()))
with check ((select public.is_internal_user()));

-- Notifications: dealers receive their dealer-specific client notifications;
-- employees receive internal notifications; admins can inspect all.
create policy notifications_read_by_audience
on public.notifications for select to authenticated
using (
  (select public.is_admin_user())
  or (
    (select public.current_user_role()) = 'employee'
    and audience = 'internal'
    and (recipient_id is null or recipient_id = (select auth.uid()))
  )
  or (
    (select public.current_user_role()) = 'client'
    and audience = 'client'
    and dealer_id = (select public.current_user_dealer_id())
    and (recipient_id is null or recipient_id = (select auth.uid()))
  )
);

create policy notifications_internal_insert
on public.notifications for insert to authenticated
with check ((select public.is_internal_user()));

create policy notifications_update_own_audience
on public.notifications for update to authenticated
using (
  (select public.is_admin_user())
  or (
    (select public.current_user_role()) = 'employee'
    and audience = 'internal'
    and (recipient_id is null or recipient_id = (select auth.uid()))
  )
  or (
    (select public.current_user_role()) = 'client'
    and audience = 'client'
    and dealer_id = (select public.current_user_dealer_id())
    and (recipient_id is null or recipient_id = (select auth.uid()))
  )
)
with check (
  (select public.is_admin_user())
  or (
    (select public.current_user_role()) = 'employee'
    and audience = 'internal'
    and (recipient_id is null or recipient_id = (select auth.uid()))
  )
  or (
    (select public.current_user_role()) = 'client'
    and audience = 'client'
    and dealer_id = (select public.current_user_dealer_id())
    and (recipient_id is null or recipient_id = (select auth.uid()))
  )
);

create policy notifications_admin_delete
on public.notifications for delete to authenticated
using ((select public.is_admin_user()));

-- Audit logs are admin-readable only. Inserts should be performed by trusted
-- database triggers or server-side code, not directly by browser clients.
create policy audit_logs_admin_read
on public.audit_logs for select to authenticated
using ((select public.is_admin_user()));

commit;
